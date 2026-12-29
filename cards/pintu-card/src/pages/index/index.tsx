import { useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import { CustomNavSpace } from '@/components/custom-nav-space'
import { GALLERY_PETS } from '@/lib/pet-gallery-pool'

export default function Index() {
  const [failedIds, setFailedIds] = useState<number[]>([])

  const markFailed = (id: number) => {
    if (failedIds.indexOf(id) === -1) setFailedIds([...failedIds, id])
  }

  return (
    <View className="flex min-h-screen flex-col bg-orange-50 px-5 pb-10">
      <CustomNavSpace />

      <View className="mt-2 flex flex-col">
        <View className="flex flex-row items-center">
          <View className="rounded-full bg-amber-200 px-3 py-1">
            <Text className="text-xs font-medium text-amber-900">萌宠滑块拼图 · 插画集</Text>
          </View>
        </View>
        <Text className="mt-3 text-2xl font-bold text-stone-800">萌宠画廊</Text>
        <Text className="mt-2 text-sm leading-6 text-stone-600">
          把拼图里的软萌瞬间装进口袋。每一幅小画都是一段暖洋洋的陪伴，挑一张最喜欢的，回卡面亲手拼出来吧。
        </Text>
      </View>

      <View className="mt-2 flex flex-col">
        {GALLERY_PETS.map((pet) => (
          <View key={pet.id} className="mt-5 flex w-full flex-col rounded-3xl bg-white p-4 shadow-sm">
            {failedIds.indexOf(pet.id) !== -1 ? (
              <View className="flex aspect-square w-full flex-col items-center justify-center rounded-2xl bg-amber-100 px-6">
                <Text className="text-lg font-semibold text-stone-700">{pet.title}</Text>
                <Text className="mt-2 text-center text-sm leading-6 text-stone-500">
                  画面正在赶来，先读一句今日份的温柔吧。
                </Text>
              </View>
            ) : (
              <Image
                src={pet.url}
                mode="aspectFill"
                className="aspect-square w-full rounded-2xl bg-amber-100"
                onError={() => markFailed(pet.id)}
              />
            )}
            <Text className="mt-3 block text-base font-semibold text-stone-800">{pet.title}</Text>
            <Text className="mt-1 block text-sm leading-6 text-stone-500">{pet.line}</Text>
          </View>
        ))}
      </View>

      <View className="mt-6 flex flex-col rounded-2xl bg-amber-100 p-4">
        <Text className="text-sm font-semibold text-stone-800">卡面速玩小锦囊</Text>
        <Text className="mt-1 block text-xs leading-5 text-stone-600">
          卡面支持 2×2、3×3、4×4、5×5 四种块数，点空位凹槽里的「开始」再动第一块；「随机图片」可从十二张原创萌宠插画里换一幅新心情，数字角标也能按喜好开关。
        </Text>
      </View>
    </View>
  )
}
