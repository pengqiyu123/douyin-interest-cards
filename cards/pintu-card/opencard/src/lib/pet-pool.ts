/** 12 张原创萌宠插画（均已通过 interest-card-cli transfer-file 转存到平台图床 douyinpic.com） */
export interface PetPic { id: number; name: string; url: string; line: string }

export const PET_POOL: readonly PetPic[] = [
  { id: 1, name: "橘猫柴犬野餐", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/c108b2b91ce4.jpg", line: "微风、野餐垫和好朋友，今天的快乐刚刚开席。" },
  { id: 2, name: "白兔松鼠茶会", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/815acec3baee.jpg", line: "泡一壶暖暖的茶，把温柔慢慢倒进杯子里。" },
  { id: 3, name: "萌宠海边沙堡", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/2c68db5e2dd1.jpg", line: "海浪轻轻拍岸，小小的沙堡装着大大的梦想。" },
  { id: 4, name: "柯基公园飞盘", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/ae4f0d85d639.jpg", line: "接住飞起来的快乐，奔跑的小短腿最闪亮。" },
  { id: 5, name: "猫咪冬日暖炉", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/f2afa44410bc.jpg", line: "炉火噼啪作响，窝在暖意里打个长长的盹。" },
  { id: 6, name: "小熊猫抱竹笋", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/d6a84e5217d7.jpg", line: "抱紧心爱的竹笋，认真吃饭就是头等大事。" },
  { id: 7, name: "柴犬樱花温泉", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/2002d18e2cd1.jpg", line: "樱花落在汤面，泡得暖洋洋忘记所有烦恼。" },
  { id: 8, name: "小兔胡萝卜农场", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/9c2660ecfa88.jpg", line: "阳光洒满农场，每一根胡萝卜都甜脆可口。" },
  { id: 9, name: "橘猫甜品屋", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/cf6705b76095.jpg", line: "刚出炉的甜点香气，是属于你的小小奖励。" },
  { id: 10, name: "刺猬摘苹果", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/2b4aa1d44ac9.jpg", line: "背上红红的苹果，把秋天的好运带回家。" },
  { id: 11, name: "仓鼠囤瓜子", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/1378a0e6d444.jpg", line: "腮帮子塞得鼓鼓的，安全感就是这么简单。" },
  { id: 12, name: "小鹿雨后彩虹", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/0ec4f73efa75.jpg", line: "雨过天晴抬头看，彩虹正穿过柔软的树梢。" },
]

export const PET_PIC_IDS: readonly number[] = PET_POOL.map((p) => p.id)
