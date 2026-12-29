#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
经典华容道提示表 K1C1 编码器（只读参考工具，独立可运行，无第三方依赖）。

输入：同目录 klotski-hints-packed.txt
      每行定长 15 字符：KKKKKKKKKK:FMDD
        - 10 位 key（字母表 0123456789abcdefghij 中 10 个不重复字符，字典序排列）
        - ':' 分隔
        - F、M：from / to 各 1 个 ASCII 字符（同字母表）
        - DD：dist 的 2 位小写 hex（1..93）
输出：同目录 hints-k1c1-base64.txt（单行标准 Base64，无末尾换行）

K1C1 容器规格（与 hint-codec-reference.ts 严格对应）：
  [0..3]  magic ASCII "K1C1"
  [4..7]  uint32 LE，未压缩 body 长度（= count(4B) + 全部记录）
  [8..]   LZ77 位流（MSB 优先，末字节零填充）
body 布局（即实验方案 A 去掉 "K1A1" 4 字节头后的部分）：
  uint32 LE count
  每条记录：
    p uint8                 与上一条 key 的公共前缀长度（0..10，首条为 0）
    (10-p) 字节 ASCII suffix
    from 1 字节 / to 1 字节 / dist 1 字节（dist 为十进制原值）
  重建 key = prevKey[0:p] + suffix
LZ77 token：
  flag=0 字面量：1 bit flag + 8 bit byte
  flag=1 匹配  ：1 bit flag + 12 bit offset-1（窗口 4096）+ 4 bit length-3（长度 3..18）

实测（2026-12-29，46,085 条）：
  原文 737,359 B -> K1C1 169,452 B -> Base64 225,936 字符；
  Python 往返与 Node TS 解码器逐行逐字段比对 100% 一致。

用法：
  python3 encode_hints_k1c1.py
"""

from __future__ import annotations

import base64
import os
from collections import defaultdict, deque
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "klotski-hints-packed.txt"
DST = HERE / "hints-k1c1-base64.txt"

KEY_LEN = 10
WINDOW = 4096
MIN_MATCH = 3
MAX_MATCH = 18
MAX_CANDIDATES = 64


def parse_records(text: str):
    """解析原文为 (p, suffix, from_char, to_char, dist, key) 列表。"""
    lines = text.splitlines()
    assert len(lines) == 46085, f"expected 46085 lines, got {len(lines)}"
    records = []
    prev_key = ""
    for line in lines:
        key, rest = line.split(":")
        assert len(key) == KEY_LEN and len(rest) == 4, f"bad line: {line!r}"
        f_char, t_char, dist_hex = rest[0], rest[1], rest[2:]
        dist = int(dist_hex, 16)
        p = 0
        while p < KEY_LEN and p < len(prev_key) and key[p] == prev_key[p]:
            p += 1
        records.append((p, key[p:], f_char, t_char, dist, key))
        prev_key = key
    return records


def build_body(records) -> bytes:
    """构建 K1C1 压缩前 body：uint32 count + 前缀压缩记录（不含 K1A1 magic）。"""
    out = bytearray()
    out += len(records).to_bytes(4, "little")
    for p, suffix, f_char, t_char, dist, _key in records:
        out.append(p)
        out += suffix.encode("ascii")
        out += f_char.encode("ascii")
        out += t_char.encode("ascii")
        out.append(dist)
    return bytes(out)


class BitWriter:
    """MSB 优先位写入器，finish 时末字节零填充。"""

    def __init__(self):
        self.bits: list[int] = []

    def write(self, value: int, width: int) -> None:
        for i in range(width - 1, -1, -1):
            self.bits.append((value >> i) & 1)

    def finish(self) -> bytes:
        buf = bytearray()
        for i in range(0, len(self.bits), 8):
            chunk = self.bits[i:i + 8]
            while len(chunk) < 8:
                chunk.append(0)
            value = 0
            for bit in chunk:
                value = (value << 1) | bit
            buf.append(value)
        return bytes(buf)


def lz77_compress(data: bytes) -> bytes:
    """3 字节哈希链 + 候选上限的 LZ77 压缩（与参考解码器严格对应）。"""
    head: dict[bytes, deque] = defaultdict(deque)
    bw = BitWriter()
    pos = 0
    n = len(data)
    while pos < n:
        best_len = 0
        best_off = 0
        if pos + 3 <= n:
            key3 = data[pos:pos + 3]
            candidates = [c for c in head.get(key3, ()) if pos - c <= WINDOW]
            for cand in reversed(candidates[-MAX_CANDIDATES:]):
                max_len = min(MAX_MATCH, n - pos)
                length = 0
                while length < max_len and data[cand + length] == data[pos + length]:
                    length += 1
                if length > best_len:
                    best_len = length
                    best_off = pos - cand
                    if length == MAX_MATCH:
                        break
        if best_len >= MIN_MATCH:
            bw.write(1, 1)
            bw.write(best_off - 1, 12)
            bw.write(best_len - 3, 4)
            for q in range(pos, pos + best_len):
                if q + 3 <= n:
                    head[data[q:q + 3]].append(q)
            pos += best_len
        else:
            bw.write(0, 1)
            bw.write(data[pos], 8)
            if pos + 3 <= n:
                head[data[pos:pos + 3]].append(pos)
            pos += 1
    return bw.finish()


def lz77_decompress(blob: bytes, expected_len: int) -> bytes:
    """编码器自检用解压（与 TS 解码器同语义）。"""
    bits = []
    for byte in blob:
        for i in range(7, -1, -1):
            bits.append((byte >> i) & 1)
    idx = 0
    out = bytearray()
    while len(out) < expected_len:
        flag = bits[idx]
        idx += 1
        if flag == 0:
            value = 0
            for _ in range(8):
                value = (value << 1) | bits[idx]
                idx += 1
            out.append(value)
        else:
            offset = 0
            for _ in range(12):
                offset = (offset << 1) | bits[idx]
                idx += 1
            offset += 1
            length = 0
            for _ in range(4):
                length = (length << 1) | bits[idx]
                idx += 1
            length += 3
            start = len(out) - offset
            for i in range(length):
                out.append(out[start + i])
    return bytes(out)


def encode(text: str) -> tuple[bytes, bytes]:
    records = parse_records(text)
    body = build_body(records)
    compressed = lz77_compress(body)
    container = b"K1C1" + len(body).to_bytes(4, "little") + compressed
    return body, container


def main() -> None:
    raw = SRC.read_bytes()
    text = raw.decode("ascii")
    body, container = encode(text)

    # 自检：容器解压必须还原 body
    assert container[:4] == b"K1C1"
    body_len = int.from_bytes(container[4:8], "little")
    assert body_len == len(body)
    restored = lz77_decompress(container[8:], body_len)
    assert restored == body, "LZ77 roundtrip failed"

    b64 = base64.b64encode(container).decode("ascii")
    # 无末尾换行，保证文件字符数 == Base64 长度
    DST.write_text(b64, encoding="ascii", newline="")

    print(f"source bytes       : {len(raw)}")
    print(f"records            : {len(text.splitlines())}")
    print(f"body bytes         : {len(body)}")
    print(f"K1C1 container     : {len(container)}")
    print(f"base64 chars       : {len(b64)}")
    print(f"output             : {DST}")


if __name__ == "__main__":
    main()
