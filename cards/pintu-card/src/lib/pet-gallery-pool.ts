/** 萌宠画廊展示插画与文案（与卡面图池同源的平台图床稳定地址） */
export interface GalleryPet { id: number; title: string; url: string; line: string }

export const GALLERY_PETS: readonly GalleryPet[] = [
  { id: 1, title: "橘猫柴犬野餐", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/c108b2b91ce4.jpg", line: "微风、野餐垫和好朋友，今天的快乐刚刚开席。" },
  { id: 3, title: "萌宠海边沙堡", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/2c68db5e2dd1.jpg", line: "海浪轻轻拍岸，小小的沙堡装着大大的梦想。" },
  { id: 7, title: "柴犬樱花温泉", url: "https://lf-aihub.douyinpic.com/obj/developer/card_7724577896995736362_ext/imagex-q75/2002d18e2cd1.jpg", line: "樱花落在汤面，泡得暖洋洋忘记所有烦恼。" },
]
