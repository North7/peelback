// 六種恐龍的名字、數字、住的地方、皮膚的樣子。數字的來源寫在 data.js 最上面。
export const ORDER = ['trex', 'trike', 'stego', 'brachio', 'raptor', 'ankylo'];

// len 身長、tall 多高（公尺，大約）；baby 寶寶做成多長；land 住在哪種地方；nest 巢；
// skin：tile 鱗片貼圖一張蓋多大、fold 像大象皮的皺褶占幾成、bump 凹凸多明顯、big 大鱗片占幾成、iris 眼睛顏色、lid 眼皮顏色
export const KINDS = {
  trex: {name: ['暴龍', 'Tyrannosaurus rex'], short: ['暴龍', 'T. rex'], len: 12, tall: 3.5, baby: 0.95, land: 'creek', nest: 'long', best: ['咬一口', 'Bite'],
    skin: {tile: 0.44, fold: 0.22, bump: 0.95, big: 0.35, iris: '#d08a1e', lid: '#4e3d2c'},
    hi: ['暴龍，頭很大，手很小，牙齒和香蕉差不多大。', 'T. rex: a huge head, tiny arms, and teeth as big as bananas.'],
    go: ['張大嘴，用力咬！', 'Open wide… and bite!']},
  trike: {name: ['三角龍', 'Triceratops'], short: ['三角龍', 'Triceratops'], len: 8.5, tall: 3, baby: 1.5, land: 'creek', nest: 'round', best: ['頂角', 'Horns'],
    skin: {tile: 0.62, fold: 0.10, bump: 1.05, big: 0.75, iris: '#9a6a2c', lid: '#5d5141'},
    hi: ['三角龍，臉上有三根角，頭後面還有一片大盾牌。', 'Triceratops: three horns on its face and a big shield behind its head.'],
    go: ['低下頭，把角對準前面，頂！', 'Head down, horns forward… push!']},
  stego: {name: ['劍龍', 'Stegosaurus'], short: ['劍龍', 'Stegosaurus'], len: 7, tall: 3, baby: 0.95, land: 'morrison', nest: 'round', best: ['甩尾巴', 'Tail swing'],
    skin: {tile: 0.50, fold: 0.18, bump: 0.95, big: 0.45, iris: '#a8702a', lid: '#54563a'},
    hi: ['劍龍，背上有兩排大骨板，尾巴有四根長長的刺。', 'Stegosaurus: two rows of big plates on its back and four long spikes on its tail.'],
    go: ['尾巴往旁邊甩，壞蛋不敢靠近！', 'Swing that tail! Nobody dares come close.']},
  brachio: {name: ['腕龍', 'Brachiosaurus'], short: ['腕龍', 'Brachiosaurus'], len: 20, tall: 12, baby: 1.9, land: 'morrison', nest: 'sand', best: ['吃樹葉', 'Eat leaves'],
    skin: {tile: 0.46, fold: 0.55, bump: 0.85, big: 0.3, iris: '#8a5a26', lid: '#5b5d56'},
    hi: ['腕龍，脖子好長好長，抬起頭有四層樓高。', 'Brachiosaurus: such a long neck! With its head up, it’s as tall as a four-story building.'],
    go: ['脖子伸得高高的，吃樹頂的葉子。', 'Stretch that neck up high and munch the treetops.']},
  raptor: {name: ['伶盜龍', 'Velociraptor'], short: ['伶盜龍', 'Velociraptor'], len: 2, tall: 0.5, baby: 0.62, land: 'dune', nest: 'blue', best: ['跳起來', 'Pounce'],
    skin: {tile: 0.42, fold: 0.05, bump: 0.7, big: 0.2, iris: '#e0a020', lid: '#3a2c20'},
    hi: ['伶盜龍，大家也叫牠迅猛龍。牠身上有羽毛，和火雞差不多大。', 'Velociraptor had feathers and was only about as big as a turkey.'],
    go: ['蹲下去，跳！用腳上的大爪子按住。', 'Crouch… jump! It pins things down with its big claws.']},
  ankylo: {name: ['甲龍', 'Ankylosaurus'], short: ['甲龍', 'Ankylosaurus'], len: 8, tall: 1.7, baby: 0.95, land: 'creek', nest: 'round', best: ['甩尾槌', 'Club swing'],
    skin: {tile: 0.52, fold: 0.14, bump: 1.05, big: 0.65, iris: '#9c6a26', lid: '#574a38'},
    hi: ['甲龍，全身穿著骨頭做的盔甲，尾巴有一個大槌子。', 'Ankylosaurus wore armor made of bone and had a big club on its tail.'],
    go: ['尾巴的大槌子，左邊甩一下，右邊甩一下！', 'Swing the big club: left… and right!']},
};

// 哪些部位只有某幾種有
const ONLY = {horns: ['trike'], frill: ['trike'], plates: ['stego'], spikes: ['stego'], feathers: ['raptor'], sickle: ['raptor'], armor: ['ankylo'], club: ['ankylo'], gastralia: ['trex', 'raptor'], airSacs: ['trex', 'brachio', 'raptor']};
export const has = (id, kind) => !ONLY[id] || ONLY[id].includes(kind);

export const FACTS = {
  trex: {lenS: ['和一台公車差不多長', 'About as long as a city bus'], tallS: ['量到屁股；頭抬起來更高', 'At the hips; the head could reach higher'], kg: '7', kgS: ['比一頭非洲象還重', 'Heavier than an African elephant'],
    eat: ['吃肉', 'Meat'], eatS: ['大約 60 顆牙齒，最大的連牙根大約 30 公分', 'About 60 teeth. The biggest were about 30 cm with the root'], when: ['6800 萬到 6600 萬年前', '68–66 million years ago'], where: ['北美洲', 'North America']},
  trike: {lenS: ['大約兩台汽車接起來', 'About two cars end to end'], tallS: ['比房間的天花板還高一點', 'A bit higher than a bedroom ceiling'], kg: '6–10', kgS: ['和一頭大象差不多，有的更重', 'Like an elephant, or even heavier'],
    eat: ['吃植物', 'Plants'], eatS: ['嘴巴前面像鸚鵡，後面有好幾排牙齒', 'A beak like a parrot’s, with rows of teeth behind'], when: ['6800 萬到 6600 萬年前', '68–66 million years ago'], where: ['北美洲', 'North America']},
  stego: {lenS: ['比一台汽車長很多', 'Much longer than a car'], tallS: ['連背上的骨板一起算', 'Including the plates on its back'], kg: '3–5', kgS: ['大約三台汽車那麼重', 'As heavy as about three cars'],
    eat: ['吃植物', 'Plants'], eatS: ['頭低低的，吃長得矮的植物', 'Its head was low, so it ate low plants'], when: ['大約 1 億 5000 萬年前', 'About 150 million years ago'], where: ['北美洲，歐洲也有找到', 'North America, and Europe too']},
  brachio: {lenS: ['比兩台公車短一點點', 'A little shorter than two buses'], tallS: ['抬起頭，大約四層樓高', 'With its head up: about four stories'], kg: '30–40', kgS: ['大約五頭大象加起來', 'About five elephants together'],
    eat: ['吃植物', 'Plants'], eatS: ['一天大約要吃 200 到 400 公斤的葉子', 'It needed about 200 to 400 kg of leaves a day'], when: ['大約 1 億 5000 萬年前', 'About 150 million years ago'], where: ['北美洲', 'North America']},
  raptor: {lenS: ['一大半都是尾巴', 'More than half of it is tail'], tallS: ['量到屁股，大約到小朋友的大腿', 'At the hips: about as high as a child’s thigh'], kg: '15', kgS: ['和一隻中型狗差不多', 'About the same as a medium dog'],
    eat: ['吃肉', 'Meat'], eatS: ['抓比較小的動物吃', 'It caught smaller animals'], when: ['大約 7500 萬到 7100 萬年前', 'About 75–71 million years ago'], where: ['亞洲的蒙古', 'Mongolia, in Asia']},
  ankylo: {lenS: ['大約兩台汽車接起來', 'About two cars end to end'], tallS: ['身體低低寬寬的，不容易被翻倒', 'Low and wide, so it was hard to tip over'], kg: '5–8', kgS: ['和一頭大象差不多重', 'About as heavy as an elephant'],
    eat: ['吃植物', 'Plants'], eatS: ['一天大約要吃 60 公斤', 'About 60 kg a day'], when: ['6800 萬到 6600 萬年前', '68–66 million years ago'], where: ['北美洲', 'North America']},
};

// 每一種不一樣的介紹：[中文說明, 中文小發現, 英文說明, 英文小發現]。沒寫的用 data.js 裡共用的。
const OVER = {
  trex: {
    head: ['暴龍的頭又大又重，比你還要長。鼻子很靈，遠遠的就聞得到。', '兩隻眼睛都朝前面看，所以知道獵物離牠多遠。', 'Its head was big and heavy, longer than you are tall. It had a great sense of smell, too.', 'Both eyes faced forward, so it could tell how far away things were.'],
    arms: ['暴龍的手小小的，大約 1 公尺，和大人的手臂差不多長。一隻手有兩根手指。', '手為什麼這麼小？科學家還在想。你猜呢？', 'Its arms were tiny: about 1 meter, close to a grown-up’s arm. Each hand had two fingers.', 'Why so small? Scientists are still wondering. What do you think?'],
    legs: ['兩隻又粗又壯的後腳撐起整個身體。三根大腳趾踩在地上，像鳥的腳。', '暴龍走路的速度，和我們走路差不多快。', 'Two thick, strong legs held up its whole body. Three big toes touched the ground, like a bird’s.', 'It probably walked about as fast as we do.'],
    tail: ['長長的尾巴往後伸，剛好和前面的大頭平衡，像翹翹板。', '以前的人以為牠拖著尾巴走，後來才知道尾巴是抬起來的。', 'The long tail balanced the big head in front, like a seesaw.', 'People once thought it dragged its tail. Now we know it held it up.'],
    teeth: ['大約 60 顆牙齒，又粗又尖，可以把骨頭咬碎。', '牙齒掉了會再長新的，所以有長有短。', 'About 60 thick, pointy teeth, strong enough to crush bone.', 'Lost teeth grew back, so some are long and some are short.'],
    jawMuscle: ['咬東西的肌肉超級大，暴龍咬東西的力氣，在陸地的動物裡面數一數二。', '手放在臉旁邊咬一咬，你也摸得到這塊肌肉。', 'These muscles were enormous. Its bite was one of the strongest of any land animal ever.', 'Touch your cheek and bite down. You can feel yours, too.'],
    baby: ['剛出生的暴龍寶寶，比一隻大狗還小。牠要長大約 20 年才會變成大暴龍。', '科學家還沒找到暴龍的蛋，這裡的蛋和巢是照牠的親戚想像的。', 'A newborn T. rex was smaller than a big dog. It took about 20 years to grow up.', 'No one has found a T. rex egg yet. This nest is imagined from its relatives.'],
  },
  trike: {
    head: ['三角龍的頭是陸地動物裡面最大的幾個之一，最長大約 2.5 公尺。', '嘴巴前面尖尖彎彎的，像鸚鵡，可以把硬硬的植物剪斷。', 'Its head was one of the biggest of any land animal, up to about 2.5 meters long.', 'The front of its mouth is curved like a parrot’s beak, for snipping tough plants.'],
    arms: ['前腳有五根腳趾，前面三根有小小的蹄。', '前腳比後腳短，所以頭低低的，剛好吃得到地上的植物。', 'The front feet had five toes. Three of them had little hooves.', 'The front legs were shorter, so its head was low, close to its food.'],
    legs: ['後腳像粗粗的柱子，撐住又大又重的身體。', '數數看，後腳有幾根腳趾？有四根。', 'The back legs were like thick pillars holding up a heavy body.', 'Count the toes on a back foot. There are four.'],
    tail: ['三角龍的尾巴比較短，走路的時候輕輕左右擺。', '和暴龍的尾巴比比看，誰比較長？', 'Its tail was short and swung gently as it walked.', 'Compare it with a T. rex tail. Whose is longer?'],
    teeth: ['嘴巴裡面有好幾百顆牙齒，一顆疊著一顆，像一把大剪刀。', '前面的牙齒磨平了，下面的新牙就往上頂。', 'There were hundreds of teeth stacked together, working like big scissors.', 'When the top ones wore down, new ones pushed up from below.'],
    baby: ['三角龍寶寶的角只有一點點大，長大才會變得又長又尖。', '找到過最小的頭骨只有 38 公分。蛋還沒找到，這裡是照親戚想像的。', 'A baby’s horns were just little stubs. They grew long and sharp later.', 'The smallest skull found is only 38 cm long. No eggs have been found, so this nest is imagined from relatives.'],
  },
  stego: {
    head: ['劍龍的身體那麼大，頭卻小小長長的。', '嘴巴前面沒有牙齒，像鳥的嘴一樣硬硬的。', 'For such a big body, its head was small and narrow.', 'The front of its mouth had no teeth, just a hard beak.'],
    brain: ['劍龍的腦袋很小，大概只有一顆梅子那麼大。', '有人說牠屁股有第二個腦，其實沒有喔。', 'Its brain was tiny, only about the size of a plum.', 'Some people said it had a second brain in its hips. It didn’t!'],
    tail: ['尾巴很有力，可以往左邊、往右邊甩。最後面有四根尖尖的刺。', '按「甩尾巴」看看。', 'A strong tail that could swing left and right, with four sharp spikes at the end.', 'Press Tail swing to see.'],
    legs: ['後腳比前腳長很多，所以屁股高高的，頭低低的。', '看看背的形狀，像不像一座小山？', 'The back legs were much longer than the front ones, so its hips were high and its head was low.', 'Look at its back. Doesn’t it look like a little hill?'],
    baby: ['劍龍寶寶的骨板還很小，會跟著身體一起長大。', '蛋和巢是照其他恐龍想像的。', 'A baby’s plates were still small. They grew along with its body.', 'The eggs and nest are imagined from other dinosaurs.'],
  },
  brachio: {
    head: ['和身體比起來，腕龍的頭好小。鼻孔的骨頭高高的，在眼睛前面。', '頭小小的，長長的脖子才抬得動。', 'Its head was tiny for its body. The nose bones made a tall bump in front of the eyes.', 'A small head is easier for a long neck to lift.'],
    arms: ['腕龍的前腳比後腳還長，所以肩膀高高的，像長頸鹿。', '牠的名字就是「手臂蜥蜴」的意思。', 'Its front legs were longer than its back legs, so its shoulders were high, like a giraffe’s.', 'Its name means “arm lizard”.'],
    legs: ['腳像四根大柱子，直直的站著，才撐得住這麼重的身體。', '大象的腳也是這樣直直的。', 'Its legs were like four big pillars, straight up and down, to hold so much weight.', 'Elephants stand on straight legs like this, too.'],
    neckBones: ['脖子大約 8 公尺長，可是骨頭裡面有很多空空的洞，所以不會太重。', '這是照牠的近親長頸巨龍算的，因為腕龍的脖子還沒有找齊。', 'Its neck was about 8 meters long, but the bones were full of hollows, so it wasn’t too heavy.', 'This comes from its close relative Giraffatitan, because no complete Brachiosaurus neck has been found.'],
    neckMuscle: ['長長的脖子上面有一條一條的肌肉，把頭拉高、放低。', '你抬頭看天空的時候，也在用脖子的肌肉。', 'Long muscles along the neck pulled the head up and let it down.', 'You use your neck muscles, too, when you look up at the sky.'],
    teeth: ['牙齒像小湯匙，用來把葉子拉下來。牠不太嚼，直接吞下去。', '嚼東西要很大的頭，牠的頭太小了。', 'Teeth like little spoons pulled leaves off the branches. It hardly chewed, it just swallowed.', 'Chewing needs a big head, and its head was small.'],
    gut: ['吃下去的葉子在長長的腸子裡，慢慢變成力氣，要花好幾天。', '所以腕龍的肚子才會這麼大。', 'Leaves turned slowly into energy in its long gut. It took days.', 'That’s why its belly was so big.'],
    baby: ['腕龍的家族會生下圓圓的蛋，比柚子小一點。寶寶從這麼小，長到像房子一樣大。', '這裡的蛋和巢，是照牠的親戚泰坦巨龍做的。', 'Dinosaurs in this family laid round eggs smaller than a melon. From that, a baby grew as big as a house.', 'The eggs and nest here follow its relatives, the titanosaurs.'],
  },
  raptor: {
    head: ['伶盜龍的頭長長扁扁的，眼睛很大，看得很清楚。', '電影裡的伶盜龍畫得太大了，真的只和火雞差不多大。', 'A long, narrow head with big eyes that saw well.', 'Movies make it far too big. The real one was about the size of a turkey.'],
    arms: ['手臂上長著長長的羽毛，像翅膀，可是牠不會飛。一隻手有三根手指。', '科學家在手臂的骨頭上，找到長羽毛的小凸點。', 'Its arms had long feathers like wings, but it couldn’t fly. Each hand had three fingers.', 'Scientists found little bumps on the arm bone where the feathers were attached.'],
    legs: ['腳長長的，跑起來很快。走路的時候，大爪子翹起來，只用兩根腳趾踩地。', '看看牠的腳印，只有兩根腳趾。', 'Long legs made it a quick runner. It walked on two toes and held the big claw up.', 'Look at its footprints: only two toes!'],
    tail: ['尾巴硬硬的、直直的，轉彎的時候幫忙保持平衡。', '跑步急轉彎的時候，你的手也會張開，對不對？', 'The tail was stiff and straight, and helped it balance on sharp turns.', 'When you turn fast, you stick out your arms too, right?'],
    belly: ['肚子上有軟軟的絨毛，可以保暖。', '真正的顏色沒有人知道，這是科學家猜的。', 'Its belly had soft fluff that kept it warm.', 'Nobody knows the real colors. These are a guess.'],
    back: ['背上蓋著短短的羽毛，摸起來可能像小雞。', '現在的鳥，就是恐龍的後代。', 'Short feathers covered its back. It may have felt like a chick.', 'Today’s birds are the descendants of dinosaurs.'],
    teeth: ['牙齒小小彎彎的，往後面勾，咬住就不容易跑掉。', '邊邊像小鋸子一樣，一格一格的。', 'Small teeth curved backward, so prey couldn’t slip away.', 'The edges had tiny notches, like a little saw.'],
    baby: ['牠的親戚會坐在巢上孵蛋，像鳥媽媽一樣。', '親戚的蛋是藍綠色的，所以這裡也做成藍綠色。', 'Its relatives sat on their nests to keep the eggs warm, just like birds.', 'Their eggs were blue-green, so these are blue-green, too.'],
  },
  ankylo: {
    head: ['甲龍的頭又寬又扁，連頭上都蓋滿骨頭，後面還有尖尖的角。', '頭的寬度比長度還要大。', 'Its head was wide and flat, covered in bone, with pointed horns at the back.', 'The head was wider than it was long!'],
    arms: ['前腳短短粗粗的，讓身體貼近地面，肚子就不容易被咬到。', '肚子下面比較軟，沒有盔甲。', 'Short, thick front legs kept it low, so its belly was hard to bite.', 'The belly was softer, with no armor.'],
    legs: ['四隻腳短短粗粗的，走得慢慢的，可是站得很穩。', '你可以蹲低一點走路，學學看甲龍。', 'Four short, thick legs. It was slow, but very steady.', 'Try walking low like an Ankylosaurus.'],
    back: ['盔甲中間的皮膚是一顆一顆小小的鱗片，這樣身體才彎得過來。', '如果全身都是硬硬的，就沒辦法轉彎了。', 'Between the armor plates, the skin had tiny scales, so its body could still bend.', 'If it were stiff all over, it couldn’t turn around.'],
    tail: ['尾巴的後半段骨頭連在一起，硬得像球棒的握把。', '前半段才會彎，用來甩後面的大槌子。', 'The back half of the tail was locked stiff, like the handle of a bat.', 'The front half bent, to swing the big club.'],
    teeth: ['牙齒小小的，像一片一片小葉子。', '吃軟軟的植物，不用很大的牙齒。', 'Its teeth were tiny and shaped like little leaves.', 'Soft plants don’t need big teeth.'],
    baby: ['寶寶的尾巴還沒有大槌子，長大才會慢慢變出來。', '蛋還沒找到，這裡的蛋和巢是照其他恐龍想像的。', 'A baby had no big club yet. It grew later.', 'No eggs have been found. The nest is imagined from other dinosaurs.'],
  },
};
export const kindText = (base, id, kind) => {
  const o = OVER[kind]?.[id];
  const b = kind && ['trex', 'raptor'].includes(kind) && base.hand ? {...base, name: base.hand[0], en: base.hand[1]} : base;
  return o ? {...b, say: o[0], fact: o[1], sayEn: o[2], factEn: o[3]} : b;
};
