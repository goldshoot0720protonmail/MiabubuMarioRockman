'use strict';

// Stage numbers are in reading order on the selection grid, skipping the gate.
// Each guardian pilots its own mech. A victory unlocks the corresponding skill slot.
const RingEditions={
  2:{
    title:'星環救援',world:'worlds',skill:'雙重跳躍',hint:'空中再跳一次可收集星星。走到梯子前按 ↑ 攀爬，黃燈亮起時跳過光柱。',
    bosses:'泡泡人 空氣人 快速人 熱力人 木頭人 金屬人 閃光人 衝撞人',
    names:'珊瑚井 雲端航港 赤色快線 熔岩回廊 螢光林地 齒輪工場 極夜稜鏡 雷電高塔',
    powers:'波紋泡沫 風翼連射 疾速迴旋 熔核爆裂 森林屏障 合金穿透 閃光追蹤 星火散射',
    scenes:'50612473',styles:'50612743',effects:'61328547',order:'54103762',forts:[['威利城堡',6]],
    ending:'雲海上方，八座星站重新接通。喵布布乘著第一列快車回家。'
  },
  3:{
    title:'荒星密令',world:'earth',skill:'滑壘',hint:'在地面按 C 滑壘，短暫避開敵人的攻擊。',
    bosses:'火花人 蛇人 針刺人 堅硬人 陀螺人 雙子人 磁力人 暗影人',
    names:'火花車間 蛇紋雨林 針葉棧道 鋼岩山谷 旋轉碼頭 雙影海窟 磁極冰原 夜櫻神社',
    powers:'火花散射 蛇行波 刺針連射 硬殼爆裂 旋風屏障 雙影穿透 磁力追蹤 暗影回刃',
    scenes:'32604571',styles:'32517604',effects:'76128543',order:'63415270',
    forts:[['雙子回聲',1],['針刺回聲',1],['暗影回聲',1],['火花回聲',1],['破界決鬥',1],['威利城堡',6]],
    ending:'荒星傳來最後一封密電。失聯的探索隊全員平安。'
  },
  4:{
    title:'深海曙光',world:'earth',skill:'蓄力',hint:'按住 X 連射集氣，光環亮起時放開，發出穿透光束。C 可滑壘。',
    bosses:'圓環人 潛水人 骷髏人 法老人 燈泡人 蟾蜍人 鑽頭人 灰塵人',
    names:'光輪工廠 深海航道 白骨冰川 沙海遺跡 晨光樹海 暴雨海岸 掘進竹林 廢棄神社',
    powers:'圓環迴旋 潛流追蹤 白骨屏障 烈日爆發 光束連射 落雨波紋 地鑽穿透 塵埃散射',
    scenes:'35702461',styles:'25740613',effects:'34821657',order:'54307216',forts:[['柯薩克基地',4],['威利城堡',4]],
    ending:'潮汐恢復了節奏，第一道晨光照進沉睡的深海基地。'
  },
  5:{
    title:'彗星之約',world:'worlds',skill:'星鳥支援',hint:'取得星星會召來星鳥。星鳥跟隨你，定時發出追蹤光彈。',
    bosses:'岩石人 重力人 水晶人 衝鋒人 汽油彈人 波浪人 星星人 旋翼人',
    names:'岩漿地脈 逆重力塔 水晶洞窟 磁浮列車 紅葉前線 潮汐電站 星光雪原 迴風雲港',
    powers:'岩石爆裂 重力追蹤 晶體穿透 衝鋒連射 火雨散射 海潮波紋 流星屏障 旋翼回刃',
    scenes:'13462570',styles:'73416502',effects:'24517683',order:'61724035',forts:[['布魯斯基地',4],['威利城堡',4]],
    ending:'彗星掠過夜空，星鳥帶著飛行紀錄回到了天文台。'
  },
  6:{
    title:'遠古天穹',world:'earth',skill:'噴射背包',hint:'跳起後按住 C 噴射上升。落地會重新補滿燃料。',
    bosses:'暴雪人 風人 火焰人 植物人 戰斧人 大和人 騎士人 人馬人',
    names:'暴雪山巔 季風海灣 火焰沙丘 食蟲雨林 獵風竹海 千鳥神社 鐘塔城門 海底遺都',
    powers:'冰晶屏障 風壓連射 火球爆發 藤蔓追蹤 飛斧回刃 櫻花散射 鐵騎穿透 星河波紋',
    scenes:'74026135',styles:'70153246',effects:'81243756',order:'12034567',forts:[['X 先生基地',4],['威利城堡',4]],
    ending:'古城解除了封印，雲層散開，飛行船終於能穿越天穹。'
  },
  X:{
    title:'極光迴路',world:'space',skill:'裝甲衝刺',hint:'按 C 在地面或空中衝刺。貼牆按跳躍可蹬牆，每兩位頭目強化一階裝甲。',
    bosses:'飛彈章魚 冰凍企鵝 裝甲犰狳 燃燒猛獁 暴風鐵鷹 迴旋鍬形蟲 電光山魈 刺針變色龍',
    names:'深藍迴路 極光衛星 隕鐵隧道 火山基地 風暴航廈 赤色電梯 高壓核心 光學溫室',
    powers:'渦流追蹤 冰雪屏障 裝甲穿透 熔火爆裂 暴風連射 折返光刃 電弧散射 幻彩波紋',
    scenes:'57410632',styles:'57160342',effects:'48521376',order:'13456207',forts:[['極光要塞',4]],
    ending:'極光跨過赤道，失控的軌道網路再次回應地面。'
  },
  X2:{
    title:'翡翠群島',world:'worlds',skill:'雙重蓄力',hint:'蓄滿後放開 X 可連發兩道光束。空中可按 C 衝刺，貼牆可蹬跳。',
    bosses:'電索海綿 菌傘衛士 翠綠蜥蜴 金甲大鍬 紫電狼蛛 赤羽鸚鵡 星塵粉蝶 銀光變色龍',
    names:'翡翠氣象站 孢子樹冠 海晶巢穴 黃金採礦區 光纜之城 地熱機場 雲層花園 極地雷達',
    powers:'電索回刃 孢子波紋 翠光穿透 甲殼屏障 閃電追蹤 赤羽爆裂 星塵散射 銀光連射',
    scenes:'32546107',styles:'24573106',effects:'36584271',order:'06723541',forts:[['獵星塔',5]],
    ending:'雷達上亮起整片群島，修好的氣象站為船隊指引航線。'
  },
  X3:{
    title:'軌道危機',world:'space',skill:'脈衝裝甲',hint:'按 C 衝刺時展開護盾。貼牆按跳躍可蹬牆，蓄滿後放開 X 發射光束。',
    bosses:'爆破黃蜂 霓虹海馬 重力甲蟲 劇毒犀牛 冰河水牛 剪刀蝦 螺旋犀牛 電流鯰魚',
    names:'空港外環 潮汐研究所 重力坑道 翠色實驗室 永凍城區 珊瑚船塢 深層地核 雲端電廠',
    powers:'蜂群追蹤 極光波紋 重力屏障 毒針連射 冰晶散射 迴旋剪 螺旋穿透 電流爆發',
    scenes:'65427013',styles:'05437216',effects:'46817352',order:'45601732',forts:[['天環研究所',4]],
    ending:'最後一枚衛星回到軌道，天環實驗室傳來平安訊號。'
  },
  X4:{
    title:'雙星戰線',world:'space',skill:'雙星模式',hint:'X 可蓄力遠射。ZERO 以近身連斬抵消光彈。兩種模式都能按 C 衝刺與蹬牆跳。',
    bosses:'網路蜘蛛 分身孔雀 暴風貓頭鷹 岩漿龍 噴射魟魚 斬擊獅 霜凍海象 叢林蘑菇',
    names:'電子叢林 虛擬空間 風暴艦隊 火山口 海灣競速 星際列車 冰封基地 菌絲實驗室',
    powers:'電網追蹤 幻影散射 翼風連射 岩漿爆裂 深海波紋 月弧回刃 寒冰屏障 螺旋穿透',
    scenes:'34615072',styles:'34015276',effects:'47126385',order:'17205634',forts:[['軌道軍港',1],['雙星要塞',3]],
    ending:'兩顆星星再次相遇。喵布布帶著夥伴飛向新的黎明。'
  }
};
const RingId=(()=>{
  const id=new URLSearchParams(location.search).get('game')?.toUpperCase();
  return Object.hasOwn(RingEditions,id)?id:'2';
})();
const RingEpisode=RingEditions[RingId];
const RingX=RingId.startsWith('X');
const RingSeed=Object.keys(RingEditions).indexOf(RingId);
