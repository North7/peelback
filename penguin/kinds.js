// 六種企鵝的名字、數字和「和皇帝企鵝不一樣」的介紹。2026-12-22 逐條查證，來源（擇要）：
//   身高：各來源量法不同（有的是站高、有的是嘴到尾的體長），這裡用整數、畫面上一律寫「大約」
//   國王：NZ Birds Online、AAD、Oceana、ADW（最深 343 公尺、孵約 54 天、放腳上、主要吃燈籠魚；寶寶全身褐色絨毛，早期探險家以為是另一種「毛毛企鵝」）
//   巴布亞：NZ Birds Online、ADW、UKAHT、Oceana（最深約 200 公尺、時速約 36 公里、石頭巢可超過 1,700 顆、公的會挑石頭送母的）
//   阿德利：AAD、Australian Museum、NZ Birds Online、SeaWorld（最深 175 公尺、會偷鄰居的石頭、主要吃磷蝦、嘴巴一大半被羽毛蓋住）
//   黑腳：SDZ、Toronto Zoo、CBD（最深 130 公尺、憋氣最久 275 秒、眼睛上面的粉紅裸皮越熱越紅、每隻斑點不同）；極危：IUCN／BirdLife 2024-10-28；叫聲像驢：Wikipedia
//   小藍：NZ Birds Online、BirdLife（最深約 70 公尺、孵約 36 天、天黑才上岸、住地洞）；Phillip Island 2005 量到 66.7 公尺、90 秒
export const ORDER = ['emperor', 'king', 'gentoo', 'adelie', 'african', 'little'];

// cm 身高（大約）；depth 最深；up 游泳時潛幾分鐘往上（不超過牠真的憋得住的時間）；fast 快轉幾倍；nest 寶寶在哪；land 腳下是什麼；ice 看不看得到極光
export const KINDS = {
  emperor: {name: ['皇帝企鵝', 'Emperor penguin'], short: ['皇帝', 'Emperor'], cm: 100, depth: 564, up: 8, fast: 15, nest: 'feet', land: 'ice', aurora: true, chick: null},
  king: {name: ['國王企鵝', 'King penguin'], short: ['國王', 'King'], cm: 85, depth: 343, up: 4.5, fast: 12, nest: 'feet', land: 'gravel', chick: 'king',
    hi: ['國王企鵝，第二高的企鵝。脖子的橘色特別亮。', 'The king penguin, second tallest of all. Its neck glows bright orange.']},
  gentoo: {name: ['巴布亞企鵝', 'Gentoo penguin'], short: ['巴布亞', 'Gentoo'], cm: 75, depth: 200, up: 2.5, fast: 8, nest: 'stones', land: 'gravel', chick: 'gentoo',
    hi: ['巴布亞企鵝，頭上像戴了白色的髮箍，嘴巴和腳是橘色的。', 'The gentoo penguin has a white headband, and an orange beak and feet.']},
  adelie: {name: ['阿德利企鵝', 'Adélie penguin'], short: ['阿德利', 'Adélie'], cm: 65, depth: 175, up: 2.2, fast: 8, nest: 'stones', land: 'snow', aurora: true, chick: 'adelie',
    hi: ['阿德利企鵝，眼睛外面有一圈白白的，像戴眼鏡。', 'The Adélie penguin has a white ring around each eye, like glasses.']},
  african: {name: ['黑腳企鵝', 'African penguin'], short: ['黑腳', 'African'], cm: 60, depth: 130, up: 1.6, fast: 6, nest: 'burrow', land: 'sand', chick: 'african',
    hi: ['黑腳企鵝，住在非洲溫暖的海邊，肚子上有黑色的小點點。', 'The African penguin lives on warm beaches and has little black spots on its belly.']},
  little: {name: ['小藍企鵝', 'Little penguin'], short: ['小藍', 'Little'], cm: 33, depth: 70, up: 0.85, fast: 4, nest: 'burrow', land: 'dune', chick: 'little',
    hi: ['小藍企鵝，世界上最小的企鵝，穿著藍色的羽毛衣。', 'The little penguin is the smallest penguin in the world, dressed in blue.']},
};

// 說明欄：住哪、身高旁的小字、體重、最深旁的小字、憋氣、孵蛋、保育
export const FACTS = {
  king: {tall: ['第二高的企鵝，只輸給皇帝企鵝', 'Second only to the emperor penguin'], kg: '9–17', fat: ['比皇帝企鵝瘦很多', 'Much slimmer than an emperor'],
    home: ['南極外面的小島', 'Islands around Antarctica'], homeS: ['島上有草、有石頭，不是住在冰上', 'Grass and stones, not ice'],
    deepS: ['企鵝裡第二會潛的', 'The second-deepest diver of all penguins'], hold: '9', holdS: ['量到最久的一次', 'The longest dive measured'],
    egg: '54', eggS: ['蛋放在腳上，爸爸媽媽輪流孵', 'On their feet, taking turns'], status: ['還算多', 'Least concern'], statusS: ['不過海水變暖，以後可能會變少', 'But warming seas could change that']},
  gentoo: {tall: ['大約到大人的大腿', 'About as high as a grown-up’s thigh'], kg: '5–8', fat: ['第三大的企鵝', 'The third-largest penguin'],
    home: ['南極半島和附近的島', 'The Antarctic Peninsula and nearby islands'], homeS: ['喜歡沒有結冰的石頭海邊', 'They like ice-free, stony shores'],
    deepS: ['平常不會潛這麼深', 'Most dives are much shallower'], speed: '36', speedS: ['常被說是游最快的企鵝', 'Often called the fastest swimmer of all penguins'],
    egg: '35', eggS: ['下在小石頭圍成的巢裡', 'In a nest made of small stones'], status: ['還算多', 'Least concern'], statusS: ['一樣要好好保護', 'They still need care']},
  adelie: {tall: ['比皇帝企鵝矮很多', 'Much shorter than an emperor'], kg: '4–6', fat: ['和一隻貓差不多重', 'About as heavy as a cat'],
    home: ['南極', 'Antarctica'], homeS: ['和皇帝企鵝一樣，一年到頭都在南極', 'Like the emperor, it stays in the far south all year'],
    deepS: ['平常不會潛這麼深', 'Most dives are much shallower'],
    egg: '36', eggS: ['下在小石頭圍成的巢裡', 'In a nest made of small stones'], status: ['還算多', 'Least concern'], statusS: ['牠們很需要海冰，海冰變少就會有麻煩', 'They depend on sea ice, which is shrinking']},
  african: {tall: ['比餐桌矮一點', 'A bit lower than a dinner table'], kg: '2–5', fat: ['平均大約 3 公斤', 'About 3 kg on average'],
    home: ['非洲南邊的海邊', 'The coast of southern Africa'], homeS: ['那裡很溫暖，不會下雪。企鵝不一定住在冰上', 'It’s warm there. Not every penguin lives on ice!'],
    deepS: ['平常大約潛 25 公尺', 'Usually about 25 meters'], hold: '4.5', holdS: ['量到最久的一次', 'The longest dive measured'],
    egg: '40', eggS: ['下在地洞或樹叢下面，太陽才曬不到', 'In a burrow or under a bush, out of the sun'], status: ['極危', 'Critically endangered'], statusS: ['魚變少，黑腳企鵝也剩下很少了，非常需要保護', 'Fish are getting scarce, and very few of these penguins are left. They need our help']},
  little: {tall: ['和一把 30 公分的尺差不多', 'About as tall as a ruler'], kg: '1', fat: ['和一公升的牛奶差不多重', 'About as heavy as a liter of milk'],
    home: ['澳洲和紐西蘭的海邊', 'The coasts of Australia and New Zealand'], homeS: ['白天在海裡，天黑了才回家', 'At sea by day, home after dark'],
    deepS: ['平常只潛十幾公尺', 'Most dives are much shallower'], hold: '1.5', holdS: ['量到最深的那一次，潛了 90 秒', 'Its deepest measured dive lasted 90 seconds'],
    egg: '36', eggS: ['一次大約 2 顆，藏在地洞裡', 'About 2 eggs, hidden in a burrow'], status: ['還算多', 'Least concern'], statusS: ['怕狗和貓，海邊要留安靜的地方給牠們', 'Dogs and cats are a danger, so they need quiet beaches']},
};

// 部位介紹：[中文說明, 中文小發現, 英文說明, 英文小發現, 中文名, 英文名]。沒寫的就和皇帝企鵝共用。
const W_WARM = '外面的羽毛擋住風和水，裡面還有一層軟軟的小絨毛，把暖暖的空氣留在身體旁邊。', W_WARM_E = 'The outer feathers keep out wind and water. Underneath, soft little down feathers hold warm air next to the body.';
const COMMON = {
  down: [W_WARM, '海水很冷，不管住在哪裡的企鵝，都要穿這件保暖衣。', W_WARM_E, 'The sea is cold, so every penguin needs this warm layer, wherever it lives.'],
  fat: ['皮膚下面有一層脂肪，像穿了一件外套，也像帶著一個便當。', '換羽毛的時候不能下水找東西吃，就靠脂肪撐過去。', 'Under the skin is a layer of fat. It’s like a coat and a lunch box in one.', 'While growing new feathers they can’t go fishing, so they live off their fat.'],
  legMuscle: ['企鵝的腿看起來很短，其實大部分藏在身體裡面，肌肉也藏在裡面。', '走路搖搖擺擺，可是牠可以走很遠。', 'Penguin legs look short, but most of each leg, muscles and all, is hidden inside the body.', 'They waddle, but they can walk a long way.'],
  neckBones: ['企鵝的脖子其實很長，彎成一個 S 形，藏在羽毛裡。', '人的脖子有 7 節骨頭，企鵝比我們還多。', 'A penguin’s neck is actually long. It curves in an S shape under the feathers.', 'People have 7 neck bones. Penguins have more.'],
  heart: ['心臟一直把血送到全身。', '把手放在胸口，你也摸得到自己的心臟在跳。', 'The heart pumps blood around the body.', 'Put a hand on your chest and feel your own heart beating.'],
  lungs: ['企鵝和我們一樣用肺呼吸，不能在水裡呼吸，所以要回到水面換氣。', '吸一口氣，憋住，數數看你可以數到幾？', 'Penguins breathe with lungs, just like us. They can’t breathe underwater, so they must come up for air.', 'Take a breath and hold it. How high can you count?'],
  gullet: ['魚整條吞下去，從食道滑進胃裡。', '回到家，再把吃下去的東西吐一點出來，餵給寶寶。', 'Fish are swallowed whole and slide down the gullet into the stomach.', 'Back home, they bring some of it up again to feed the chick.'],
  tail: ['尾巴短短硬硬的，站著的時候幫忙撐住身體，游泳的時候幫忙轉彎。', '找找看，誰的尾巴最長？', 'The tail is short and stiff. It props up the body on land and helps steer in the water.', 'Who has the longest tail? Take a look.'],
};
const OVER = {
  king: {
    head: ['頭是黑色的，耳朵旁邊有一塊亮亮的橘色，像一支湯匙。', '和皇帝企鵝比比看，誰的橘色比較亮？', 'The head is black, with a bright orange patch shaped like a spoon.', 'Compare it with the emperor: whose orange is brighter?'],
    beak: ['嘴巴又細又長，下面有一條橘色。', '和頭比起來，國王企鵝的嘴巴比皇帝企鵝更長。', 'The beak is long and thin, with an orange stripe below.', 'For its head, a king’s beak is longer than an emperor’s.'],
    belly: ['肚子是白色的，往上慢慢變成黃色、橘色。', '肚子下面有一片皮，可以蓋住腳上的蛋和寶寶。按「寶寶」看看。', 'The belly is white and slowly turns yellow, then orange, toward the neck.', 'A fold of skin under the belly covers the egg or chick on its feet. Press Baby to see.'],
    back: ['背是銀灰色的，在太陽下面很漂亮。', '靠近看，每一片小羽毛的尖端都比較淺。', 'The back is silvery gray and lovely in the sun.', 'Look closely: every little feather has a paler tip.', '灰背', 'gray back'],
    feet: ['國王企鵝不做巢。蛋和寶寶都放在腳上，用肚子蓋住。', '爸爸和媽媽輪流站著孵，大約 54 天。', 'King penguins build no nest. The egg and chick sit on their feet, under the belly.', 'Mom and dad take turns standing guard for about 54 days.'],
    chick: ['國王企鵝的寶寶長大一點，會穿上厚厚的咖啡色絨毛衣。', '以前的探險家看到，還以為是另外一種「毛毛企鵝」。', 'As a king chick grows, it puts on a thick brown fluffy coat.', 'Early explorers thought it was a different animal: the “woolly penguin”.'],
    stomach: ['國王企鵝最常吃一種會發光的小魚，叫燈籠魚。', '冬天也會多吃一點烏賊。', 'King penguins mostly eat small glowing fish called lanternfish.', 'In winter they eat more squid.'],
  },
  gentoo: {
    head: ['頭是黑色的，眼睛上面有一塊白色，從頭頂連到另外一邊，像戴髮箍。', '頭和脖子上還有一點一點的小白斑。', 'The head is black, with a white patch over each eye that joins across the top like a headband.', 'There are tiny white flecks on its head and neck, too.'],
    beak: ['嘴巴兩邊是亮亮的橘紅色，上面是黑色。', '和腳的顏色比比看，像不像？', 'The sides of the beak are bright orange-red and the top is black.', 'Compare it with the feet. Do they match?'],
    belly: ['肚子是白色的。從水裡往上看，白肚子和亮亮的水面很像，不容易被發現。', '寶寶不站在腳上，牠住在石頭巢裡。按「寶寶」看看。', 'The belly is white. Seen from below, it looks like the bright surface of the water.', 'Gentoo chicks don’t ride on feet. They live in a nest of stones. Press Baby to see.'],
    wings: ['巴布亞企鵝游得很快，翅膀一拍，就像在水裡飛。', '最快一小時大約 36 公里，比你騎腳踏車還快。', 'Gentoos are fast swimmers. With each flap they seem to fly through the water.', 'Top speed is about 36 km an hour, faster than you can ride a bike.'],
    feet: ['腳是橘色的，有大大的爪子，可以抓住滑滑的石頭。', '六種企鵝裡面，只有牠的腳是橘色的。', 'Its feet are orange, with big claws for gripping slippery rocks.', 'Of the six penguins here, only this one has orange feet.'],
    tail: ['尾巴長長的，像一支小掃把。走路的時候，左邊掃一下、右邊掃一下。', '回頭看看其他企鵝，牠們的尾巴有這麼長嗎？', 'It has a long tail like a little broom that sweeps from side to side as it walks.', 'Look at the other penguins. Are their tails this long?'],
    chick: ['寶寶住在小石頭圍成的巢裡，背是灰色的，肚子是白色的。', '一個巢可以用到 1700 多顆小石頭。爸爸還會挑漂亮的石頭送給媽媽。', 'The chick lives in a nest made of small stones. Its back is gray and its belly is white.', 'One nest can use more than 1,700 stones. Dads pick nice ones as gifts for moms.'],
    stomach: ['巴布亞企鵝吃磷蝦、魚和烏賊，附近有什麼就吃什麼。', '磷蝦長得像小蝦子，大概和你的手指一樣長。', 'Gentoos eat krill, fish and squid, whatever is close by.', 'Krill look like little shrimp, about as long as your finger.'],
  },
  adelie: {
    head: ['整個頭都是黑色的，眼睛外面有一圈白色。', '寶寶的眼睛沒有白圈，長大才有。', 'The whole head is black, with a white ring around each eye.', 'Chicks don’t have the white ring. It comes when they grow up.'],
    beak: ['嘴巴看起來很短，因為有一大半被羽毛蓋住了。', '南極很冷，嘴巴也要穿衣服。', 'The beak looks short because much of it is covered by feathers.', 'It’s cold down there, so even the beak wears a coat.'],
    eyes: ['眼睛外面有一圈白白的，看起來像一直睜大眼睛。', '這是認出阿德利企鵝最快的方法。', 'The white ring makes it look wide-eyed all the time.', 'It’s the quickest way to tell an Adélie penguin.'],
    belly: ['肚子是白色的，背是黑色的，像穿著小禮服。', '寶寶不站在腳上，牠住在石頭巢裡。按「寶寶」看看。', 'A white belly and a black back: it looks dressed for a party.', 'Adélie chicks don’t ride on feet. They live in a nest of stones. Press Baby to see.'],
    feet: ['腳是淡粉紅色的，有大大的爪子，可以抓住冰和石頭。', '牠要用嘴巴叼石頭，一顆一顆走回家做巢。', 'Its feet are pale pink, with big claws to grip ice and rock.', 'It carries stones home in its beak, one by one, to build a nest.'],
    tail: ['尾巴長長硬硬的，站著的時候像多了一隻腳。', '走在雪上，尾巴會畫出一條線。', 'The tail is long and stiff, like an extra leg to lean on.', 'On snow, it can leave a line behind.'],
    chick: ['寶寶穿著灰色的絨毛衣，住在小石頭圍成的巢裡。雪融化了，石頭會把牠墊高，才不會濕。', '好的石頭很難找，有的企鵝還會偷拿鄰居的。', 'The chick wears gray fluff and lives in a nest of stones. When snow melts, the stones keep it high and dry.', 'Good stones are hard to find. Some penguins even steal them from the neighbors.'],
    stomach: ['阿德利企鵝最常吃磷蝦，也吃魚。', '磷蝦長得像小蝦子，大概和你的手指一樣長。', 'Adélie penguins mostly eat krill, plus some fish.', 'Krill look like little shrimp, about as long as your finger.'],
  },
  african: {
    head: ['臉是黑色的，外面有一條白色繞一圈。眼睛上面粉紅色的地方沒有羽毛。', '天氣越熱，粉紅色越明顯。血流到這裡吹吹風，身體就涼下來。', 'Its black face has a white band around it. The pink skin above each eye has no feathers.', 'The hotter it gets, the pinker it turns. Blood flows there to cool down.'],
    beak: ['嘴巴黑黑厚厚的，前面有一條灰色，尖端彎彎的，像小鉤子。', '小鉤子可以夾緊滑溜溜的魚。', 'The beak is thick and black with a gray stripe and a little hook at the tip.', 'The hook helps hold on to slippery fish.'],
    belly: ['肚子是白色的，有一條黑色繞過胸口，還有一點一點的小黑斑。', '每一隻的斑點都不一樣，像我們的指紋。數數看有幾點？', 'The belly is white, with a black band over the chest and little black spots.', 'Every penguin’s spots are different, like our fingerprints. How many can you count?'],
    feet: ['腳是黑色的，所以叫黑腳企鵝。', '牠用腳挖洞，在洞裡孵蛋，太陽才曬不到。', 'Its feet are black. In Chinese it’s called the black-footed penguin.', 'It digs a burrow with its feet, so the eggs stay out of the sun.'],
    windpipe: ['空氣從氣管進出身體，企鵝也是用這裡發出叫聲。', '黑腳企鵝的叫聲很像驢子，很大聲。點這裡就會叫。', 'Air goes in and out through the windpipe. Penguins also make their calls here.', 'This penguin sounds like a donkey, and it’s loud! Tap here to hear it.'],
    chick: ['黑腳企鵝把家做在地洞裡或樹叢下面。寶寶穿著咖啡色的絨毛衣，躲在裡面，才不會太熱。', '南極的企鵝怕寶寶太冷，牠怕寶寶太熱。', 'African penguins nest in burrows or under bushes. The chick, in brown fluff, stays inside where it’s cool.', 'Antarctic penguins worry about the cold. This one worries about the heat.'],
    stomach: ['黑腳企鵝最常吃一群一群游的小魚。', '人抓太多魚，牠就要游很遠才吃得飽。', 'African penguins mostly eat small fish that swim in big groups.', 'When people catch too many, the penguins must swim far to find a meal.'],
  },
  little: {
    head: ['頭是藍色的，下巴是白色的。', '你還看過什麼藍色的動物？', 'The head is blue and the chin is white.', 'What other blue animals have you seen?'],
    beak: ['嘴巴是黑灰色的，小小尖尖的，前面有一點鉤。', '小嘴巴，剛好吃小小的魚。', 'The beak is dark gray, small and pointy, with a tiny hook.', 'A little beak is just right for little fish.'],
    eyes: ['小藍企鵝的眼睛是灰色的，亮亮的。', '牠天黑了才上岸，走路回家。', 'A little penguin’s eyes are a shiny gray.', 'It comes ashore after dark and walks home.'],
    back: ['背是藍色的。從上面往下看，和海水的顏色很像，不容易被發現。', '其他企鵝的背是黑色或灰色，只有牠是藍色的。', 'The back is blue. Seen from above, it blends in with the sea.', 'Other penguins have black or gray backs. Only this one is blue.', '藍背', 'blue back'],
    belly: ['肚子是白色的。從水裡往上看，和亮亮的水面很像，不容易被發現。', '寶寶住在地洞裡。按「寶寶」看看。', 'The belly is white. Seen from below, it looks like the bright surface of the water.', 'The chicks live in a burrow. Press Baby to see.'],
    feet: ['腳是淡淡的粉紅色，爪子可以挖洞。', '每天晚上，一群小藍企鵝會一起走過沙灘回家。', 'Its feet are pale pink, with claws for digging.', 'Every night, groups of little penguins cross the beach together to go home.'],
    chick: ['寶寶住在地洞裡，白天爸爸或媽媽去海裡抓魚，天黑了才回來。', '一次大約生 2 顆蛋，所以常常有兩個寶寶作伴。', 'The chick lives in a burrow. Its parents fish at sea by day and come back after dark.', 'They lay about 2 eggs at a time, so a chick often has company.'],
    stomach: ['小藍企鵝吃小小的魚。', '牠一整天都在海裡找吃的。', 'Little penguins eat tiny fish.', 'They spend the whole day at sea looking for food.'],
  },
};
export const kindText = (base, id, kind) => {
  const o = kind && kind !== 'emperor' && (OVER[kind]?.[id] || COMMON[id]);
  if (!o) return base;
  return {...base, say: o[0], fact: o[1], sayEn: o[2], factEn: o[3], name: o[4] || base.name, en: o[5] || base.en};
};
