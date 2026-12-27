// 四種動物的名字、數字、住的地方、皮膚的樣子。數字的來源寫在 data.js 最上面。
export const ORDER = ['bear', 'capy', 'eleph', 'chimp'];

// len 身長、tall 多高（公尺，大約）；baby 寶寶做成多長；land 住在哪種地方；plant 植物一公尺畫幾個單位；
// skin：wr 皺紋多深、tl 皺紋貼圖一張蓋多大、iris 眼睛顏色、lid 眼皮顏色
export const KINDS = {
  bear: {name: ['北極熊', 'Polar bear'], short: ['北極熊', 'Polar bear'], len: 2.4, tall: 1.4, baby: 0.95, land: 'arctic', plant: 2.75, best: ['站起來', 'Stand up'],
    skin: {wr: 0.55, tl: 0.30, iris: '#3b2413', lid: '#1b1715'},
    hi: ['北極熊，住在很冷很冷的北極。毛看起來是白的，其實是透明的。', 'Polar bears live in the freezing Arctic. Their fur looks white, but each hair is actually clear.'],
    go: ['用後腳站起來，聞聞看遠遠的地方有什麼。', 'Up on its back legs to sniff what’s far away.'],
    walk: ['右後腳、右前腳、左後腳、左前腳。大大的腳掌踩在冰上，不容易陷下去。', 'Back right, front right, back left, front left. Those huge paws spread its weight on the ice.']},
  capy: {name: ['卡皮巴拉', 'Capybara'], short: ['卡皮巴拉', 'Capybara'], len: 1.2, tall: 0.55, baby: 0.42, land: 'wetland', plant: 2.3, best: ['泡水', 'Soak'],
    skin: {wr: 0.6, tl: 0.26, iris: '#3a2212', lid: '#4a3524'},
    hi: ['卡皮巴拉，也叫水豚，是世界上最大的老鼠親戚。', 'The capybara is the biggest rodent in the world, a giant cousin of mice.'],
    go: ['泡到水裡，只露出眼睛、耳朵和鼻子，好舒服！', 'Into the water, with just the eyes, ears and nose peeking out. Ahh!'],
    walk: ['慢慢走，一點都不急。看看腳印，後腳只有三根腳趾。', 'Slow and easy, no hurry at all. Look at the prints: just three toes on each back foot.']},
  eleph: {name: ['非洲象', 'African elephant'], short: ['大象', 'Elephant'], len: 6, tall: 3.2, baby: 1.75, land: 'savanna', plant: 1.27, best: ['噴水', 'Spray'],
    skin: {wr: 2.0, tl: 0.62, iris: '#6b4522', lid: '#4c4640'},
    hi: ['非洲象，現在陸地上最大的動物。鼻子長長的，耳朵大大的。', 'The African elephant is the biggest land animal alive today, with a long trunk and huge ears.'],
    go: ['鼻子吸水，舉高高，往背上噴！', 'Suck up water, trunk up high… and spray its back!'],
    walk: ['大象走路很安靜，因為腳底有一塊軟軟的墊子。', 'Elephants walk very quietly, thanks to a soft cushion inside each foot.']},
  chimp: {name: ['黑猩猩', 'Chimpanzee'], short: ['黑猩猩', 'Chimp'], len: 0.9, tall: 1.5, baby: 0.46, land: 'forest', plant: 1.7, best: ['敲樹根', 'Drum'],
    skin: {wr: 1.15, tl: 0.30, iris: '#6e3f1b', lid: '#4a372c'},
    hi: ['黑猩猩，和人很像很像。牠會用工具，也會抱抱。', 'Chimpanzees are a lot like us. They use tools, and they give hugs.'],
    go: ['咚咚咚！敲大樹的根，讓遠遠的朋友聽到。', 'Boom, boom, boom! It drums on tree roots so friends far away can hear.'],
    walk: ['手指彎起來，用手指的關節撐在地上走路。', 'It curls its fingers and walks on its knuckles.']},
};

// 哪些部位只有某幾種有
const ONLY = {trunk: ['eleph'], tusks: ['eleph'], footPad: ['eleph'], trunkMuscle: ['eleph'], fat: ['bear'], tail: ['bear', 'eleph']};
export const has = (id, kind) => !ONLY[id] || ONLY[id].includes(kind);

export const FACTS = {
  bear: {lenS: ['比一張床還長', 'Longer than a bed'], tallS: ['量到肩膀；站起來可以超過 2 公尺', 'At the shoulder. Standing up, it can be over 2 m'], kg: '400–500', kgS: ['公的；大約六個大人加起來', 'For a male: about six grown-ups together'],
    eat: ['吃肉', 'Meat'], eatS: ['最愛吃海豹', 'Seals are its favorite'], where: ['北極的海冰和海邊', 'Arctic sea ice and coasts']},
  capy: {lenS: ['和一個小朋友的身高差不多', 'About as long as a child is tall'], tallS: ['量到肩膀，大約到小朋友的腰', 'At the shoulder: about up to a child’s waist'], kg: '35–66', kgS: ['有的和大人一樣重', 'Some weigh as much as a grown-up'],
    eat: ['吃植物', 'Plants'], eatS: ['一天大約吃 3 公斤的草', 'About 3 kg of grass a day'], where: ['南美洲的河邊和湖邊', 'Rivers and lakes in South America']},
  eleph: {lenS: ['連鼻子一起算；比一台汽車還長', 'With the trunk: longer than a car'], tallS: ['公的，量到肩膀；比房間的天花板還高', 'For a male, at the shoulder: higher than a bedroom ceiling'], kg: '6', kgS: ['公的；大約四台汽車加起來', 'For a male: about four cars together'],
    eat: ['吃植物', 'Plants'], eatS: ['一天大約吃 75 到 150 公斤', 'About 75 to 150 kg a day'], where: ['非洲的草原和樹林', 'African grasslands and woodlands']},
  chimp: {lenS: ['從頭到屁股，腳不算', 'From head to bottom, without the legs'], tallS: ['用兩隻腳站起來的時候', 'When it stands on two legs'], kg: '30–40', kgS: ['和國小高年級的小朋友差不多', 'About the same as a 10-year-old child'],
    eat: ['什麼都吃一點', 'A bit of everything'], eatS: ['最常吃水果，也吃葉子和蟲', 'Mostly fruit, plus leaves and insects'], where: ['非洲的森林', 'African forests']},
};

// 每一種不一樣的介紹：[中文說明, 中文小發現, 英文說明, 英文小發現]。沒寫的用 data.js 裡共用的。
const OVER = {
  bear: {
    head: ['北極熊的頭比較小，脖子長長的，游泳的時候可以把頭抬出水面。', '鼻子很靈，躲在雪下面的海豹，牠也聞得到。', 'A small head on a long neck. When it swims, it can keep its head above the water.', 'Its nose is so good that it can smell a seal hiding under the snow.'],
    eyes: ['黑黑的眼睛，在水裡也看得到。', '和臉比起來，北極熊的眼睛小小的。', 'Those dark eyes can see underwater, too.', 'A polar bear’s eyes are small for its face.'],
    ears: ['耳朵小小圓圓的，毛很多，才不會凍傷。', '和大象的耳朵比比看。住在熱熱的地方，耳朵才會那麼大。', 'Small, round, furry ears don’t lose much heat.', 'Compare them with an elephant’s. Big ears are for hot places.'],
    back: ['毛是透明的，裡面空空的，光照進去才會看起來白白的。', '把毛撥開，下面的皮膚是黑色的！', 'Each hair is clear and hollow. Light bounces around inside and makes it look white.', 'Under all that fur, its skin is black!'],
    belly: ['肚子上的毛又長又厚，趴在冰上也不冷。', '游完泳，牠會甩一甩，把水甩掉。', 'Long, thick belly fur keeps it warm, even lying on ice.', 'After a swim, it shakes itself dry.'],
    arms: ['前腳掌好大，大約 30 公分寬，比一個餐盤還大。游泳的時候像船槳。', '在薄薄的冰上，大腳掌讓牠不容易踩破。', 'Its front paws are huge, about 30 cm wide, bigger than a dinner plate. They paddle like oars.', 'On thin ice, big paws help it not to break through.'],
    legs: ['後腳又粗又壯，可以整隻站起來。', '腳底也有毛，走在冰上比較不會滑。', 'Its back legs are strong enough to stand up on.', 'There’s fur under its feet, too, so it slips less on the ice.'],
    tail: ['尾巴短短的，幾乎看不到。', '住在很冷的地方，短短的尾巴比較不會冷。', 'The tail is so short you can hardly see it.', 'In the cold, a short tail stays warmer.'],
    claws: ['爪子又黑又彎，用來抓住冰，也用來抓住滑溜溜的海豹。', '每隻腳有五根爪子，數數看。', 'Dark, curved claws grip the ice, and slippery seals, too.', 'Each foot has five. Can you count them?'],
    teeth: ['一共有 42 顆牙齒，前面四顆又長又尖，用來咬住海豹。', '你有幾顆牙齒？小朋友有 20 顆。', '42 teeth in all. The four long, sharp ones in front hold on to seals.', 'How many do you have? Young children have 20.'],
    gut: ['北極熊吃肉，肉比較好消化，所以肚子裡不用很大的盲腸。', '和卡皮巴拉的肚子比比看。', 'It eats meat, which is easy to digest, so it doesn’t need a big fermenting gut.', 'Compare it with the capybara’s belly.'],
    baby: ['剛出生的時候只有大約 30 公分長，比一瓶牛奶還輕。長到這麼大，才會跟著媽媽走出雪洞。', '寶寶在雪洞裡出生，裡面比外面溫暖很多。', 'A newborn is only about 30 cm long and lighter than a big bottle of milk. At this size, it leaves the snow den with its mom.', 'Cubs are born in a den in the snow, where it’s much warmer than outside.'],
  },
  capy: {
    head: ['頭大大方方的，鼻子平平的，好像一直很放鬆。', '眼睛、耳朵、鼻子都長在頭的上面，躲在水裡的時候，剛好露出來。', 'A big, blocky head with a flat nose. It always looks relaxed.', 'Its eyes, ears and nose are all near the top, so they stay out when it hides in the water.'],
    eyes: ['眼睛長在頭的旁邊，前面、旁邊都看得到，壞蛋來了馬上知道。', '泡在水裡的時候，眼睛還是露在外面。', 'Eyes on the sides of its head can see almost all around, so nothing sneaks up on it.', 'They stay above the water when it soaks.'],
    ears: ['耳朵小小的，會動來動去聽聲音。', '潛到水裡的時候，耳朵可以貼起來，不讓水跑進去。', 'Its little ears wiggle to listen.', 'When it dives, it can press them shut to keep the water out.'],
    back: ['毛又粗又少，像刷子，摸起來刺刺的，所以上岸很快就乾了。', '小鳥常常站在牠的背上，牠也不生氣。', 'Its hair is coarse and thin, like a brush, so it dries fast.', 'Birds often sit on its back, and it doesn’t mind.'],
    belly: ['肚子圓圓的，裡面裝著很多很多草。', '大部分的時間，牠都在吃草和休息。', 'That round belly is full of grass.', 'It spends most of its time eating and resting.'],
    arms: ['前腳有四根腳趾，後腳有三根。', '腳趾中間有一點點皮連在一起，像小小的蹼，游泳比較快。', 'Four toes on each front foot, and three on each back foot.', 'There’s a little skin between the toes, like webbing, for swimming.'],
    legs: ['後腳比前腳長一點，跑起來比你想的還快。', '牠可以躲在水裡大約 5 分鐘。你可以憋氣幾秒？', 'The back legs are a bit longer, and it runs faster than you’d think.', 'It can hide underwater for about 5 minutes. How long can you hold your breath?'],
    teeth: ['一共有 20 顆牙齒，前面兩排大門牙，像剪刀一樣剪斷草。', '牙齒一輩子都在長，要一直吃草，才會磨短。', '20 teeth. The big front ones snip grass like scissors.', 'Its teeth never stop growing. Chewing grass keeps them short.'],
    claws: ['腳趾前面有厚厚的指甲，像小小的蹄。', '找一找，指甲是什麼顏色？', 'Thick nails on its toes look like tiny hooves.', 'What color are the nails?'],
    tailBones: ['卡皮巴拉幾乎沒有尾巴，只剩幾節小小的骨頭藏在屁股裡。', '你的屁股裡面，也有小小的尾巴骨。', 'A capybara has almost no tail. Just a few tiny bones are hidden inside.', 'You have a tiny tailbone inside, too.'],
    cecum: ['這個大袋子叫盲腸。草很難消化，要在這裡慢慢泡軟。', '牠會把軟軟的便便再吃一次，把剩下的營養吃乾淨。', 'This big bag is the cecum. Grass is hard to digest, so it soaks here for a long time.', 'It eats its soft poop once more to get the rest of the goodness!'],
    windpipe: ['空氣從這裡進到肺裡面。卡皮巴拉會吹口哨、喀喀叫，也會汪汪叫。', '按「叫一聲」聽聽看。', 'Air goes down here to the lungs. Capybaras whistle, click and even bark.', 'Press Call to hear.'],
    baby: ['一出生就有毛、眼睛張開，很快就會走路，也會自己吃草。', '一次大約生四到五隻。大人會一起照顧寶寶。', 'Babies are born with fur and open eyes. Soon they can walk and nibble grass.', 'There are usually four or five at a time, and the whole group helps look after them.'],
  },
  eleph: {
    head: ['大象的頭好大，可是頭骨裡面有很多空空的小洞，所以沒有那麼重。', '大象很聰明，可以記住很多朋友。', 'An elephant’s head is enormous, but its skull is full of little air spaces, so it’s lighter than it looks.', 'Elephants are smart and remember lots of friends.'],
    eyes: ['和身體比起來，眼睛小小的，旁邊有長長的睫毛擋住沙子。', '大象看遠看不太清楚，牠比較靠鼻子和耳朵。', 'Its eyes are small for its body, with long lashes that keep out dust.', 'Elephants don’t see far very well. They rely on their noses and ears.'],
    ears: ['耳朵好大，像兩把扇子。裡面有很多血管，搧一搧，身體就涼了。', '非洲象的耳朵，形狀有一點像非洲的地圖。', 'Ears like two huge fans. They’re full of blood vessels, so flapping them cools the whole body.', 'An African elephant’s ear is shaped a bit like a map of Africa.'],
    trunk: ['鼻子可以聞、喝水、拿東西、抱朋友。裡面一根骨頭也沒有。', '鼻子最前面有兩根「小手指」，可以撿起很小的東西。', 'The trunk can smell, drink, grab and hug. There isn’t a single bone in it.', 'At the tip are two little “fingers” that can pick up tiny things.'],
    tusks: ['長長的象牙其實是牙齒，用來挖土、剝樹皮。', '象牙斷了不會再長一根新的。有人為了象牙傷害大象，所以我們不要買象牙做的東西。', 'Tusks are really teeth. They dig, and peel bark off trees.', 'People have hurt elephants to take their tusks, so we should never buy ivory.'],
    back: ['皮膚厚厚的、皺皺的。皺紋可以留住水和泥巴，讓身體涼涼的。', '仔細看，身上有稀稀疏疏的毛。', 'Its skin is thick and wrinkly. The wrinkles hold water and mud that keep it cool.', 'Look closely: there are a few hairs, too.'],
    belly: ['肚子裡有很長很長的腸子，因為牠一天要吃好多好多植物。', '大象每天要花大半天在吃東西。', 'There’s a very long gut in there, because it eats so many plants.', 'Elephants spend most of the day eating.'],
    arms: ['前腳像粗粗的柱子，撐住又大又重的頭。', '大象的四隻腳不能同時離開地面，所以牠不會跳。', 'The front legs are like thick pillars holding up that heavy head.', 'An elephant can’t get all four feet off the ground at once, so it can’t jump.'],
    legs: ['後腳也直直的，站很久也不會累。', '看看牠的腳印，圓圓的，像一個大盤子。', 'The back legs are straight, too, so it can stand for a long time.', 'Look at its footprints: round, like big plates.'],
    tail: ['尾巴尖尖有長長的粗毛，像小掃把，用來趕蒼蠅。', '小象走路的時候，會用鼻子拉住媽媽的尾巴。', 'The tip has long, stiff hairs, like a little broom for swatting flies.', 'A calf may hold its mom’s tail with its trunk as they walk.'],
    claws: ['腳前面一片一片的是指甲。', '找找看，前腳有幾片？', 'Those flat shiny things on its feet are toenails.', 'How many can you find on a front foot?'],
    teeth: ['嘴巴裡面的牙齒好大，一顆可以有大約 30 公分長，上面一條一條的，用來磨碎樹葉。', '牙齒磨平了就換新的，一輩子大約換六次。', 'Its chewing teeth are huge. One can be about 30 cm long, with ridges for grinding leaves.', 'When they wear down, new ones move in. It gets about six sets in its life.'],
    heart: ['大象的心臟大約 20 公斤，比一個小朋友還重。', '心臟跳得慢慢的，身體越大的動物，心跳通常越慢。', 'An elephant’s heart weighs about 20 kg, more than a small child.', 'It beats slowly. Bigger animals usually have slower hearts.'],
    legBones: ['腿骨直直的，一根接著一根往上疊，像柱子一樣撐住身體。', '看看腳跟，其實是墊高的，像穿著軟軟的高跟鞋。', 'The leg bones stack straight up, like pillars.', 'See the heel? It’s raised up, as if it wore soft high heels.'],
    windpipe: ['空氣從鼻子一路進到肺裡面。大象會吹喇叭，也會發出很低很低的聲音。', '有些聲音太低了，人的耳朵聽不到。', 'Air travels from the trunk all the way to the lungs. Elephants trumpet, and make very deep rumbles, too.', 'Some rumbles are too low for people to hear.'],
    baby: ['小象剛出生大約 100 公斤，比大人還重。', '小象要學好久，才會用鼻子拿東西。', 'A newborn calf weighs about 100 kg, more than most grown-ups.', 'It takes a calf a long time to learn to use its trunk.'],
  },
  chimp: {
    head: ['黑猩猩的臉沒有毛，看得到牠在笑、在生氣，還是在擔心。', '眼睛上面凸凸的，叫眉骨。摸摸你的，比較平。', 'There’s no fur on its face, so you can see if it’s happy, angry or worried.', 'That ridge above its eyes is the brow. Yours is flatter.'],
    eyes: ['兩隻眼睛都朝前面看，所以知道樹枝離牠多遠，抓得準。', '你的眼睛也朝前面，和牠一樣。', 'Both eyes face forward, so it can tell how far away a branch is.', 'Your eyes face forward, too.'],
    ears: ['耳朵大大的，露在外面，形狀和你的很像。', '摸摸你的耳朵，也有彎彎的邊邊。', 'Big ears that stick out, shaped a lot like yours.', 'Feel the edge of your own ear. It curls, too.'],
    back: ['背上有長長的黑毛。牠們會互相理毛，把髒東西挑掉。', '互相理毛，就是在說：我們是好朋友。', 'Long black hair covers its back. Chimps comb through each other’s hair to clean it.', 'It’s how they say, “We’re friends.”'],
    belly: ['肚子的毛比較少，看得到一點皮膚。', '黑猩猩也有肚臍，和你一樣。', 'There’s less hair on its belly, so you can see some skin.', 'Chimps have belly buttons, just like you.'],
    arms: ['手比腳還長！抓著樹枝，就可以盪來盪去。', '牠的手和你的手很像，也有大拇指和指紋。', 'Its arms are longer than its legs! Great for swinging from branches.', 'Its hands are a lot like yours, with thumbs and even fingerprints.'],
    legs: ['腳的大拇趾往旁邊張開，像手一樣，可以抓住樹枝。', '用你的腳趾夾夾看一枝鉛筆。', 'Its big toe sticks out to the side, like a thumb, so its feet can hold branches.', 'Try picking up a pencil with your toes.'],
    claws: ['黑猩猩長的是指甲，不是爪子，和你一樣。', '看看自己的指甲。', 'Chimps have nails, not claws, just like you.', 'Look at your own nails.'],
    teeth: ['大人有 32 顆牙齒，和我們的大人一樣多。', '小時候也會換牙，乳牙有 20 顆。', 'Grown-up chimps have 32 teeth, the same as grown-up people.', 'Young ones lose their baby teeth, too. They have 20.'],
    tailBones: ['黑猩猩沒有尾巴，只有一點點小小的骨頭。', '有尾巴的是猴子，沒有尾巴的叫猿。黑猩猩是猿。', 'Chimps have no tail, just a few tiny bones.', 'Most monkeys have tails. Apes don’t, and a chimp is an ape.'],
    armMuscle: ['手臂的肌肉很有力，可以把整個身體拉到樹上。', '你可以吊單槓吊多久？', 'Strong arm muscles can pull its whole body up a tree.', 'How long can you hang from a bar?'],
    brain: ['黑猩猩很聰明。牠會把樹枝當工具，伸進洞裡釣白蟻來吃。', '黑猩猩的腦袋，大約是人的三分之一大。', 'Chimps are clever. They poke sticks into holes to fish out termites to eat.', 'A chimp’s brain is about one third the size of a person’s.'],
    armBones: ['上面一根粗的，下面兩根細的，再來是手掌和手指，和你的手一模一樣的排法。', '手指的骨頭彎彎的，剛好抓樹枝。', 'One thick bone on top, two thinner ones below, then the hand and fingers. Just like yours.', 'Its finger bones are curved, perfect for holding branches.'],
    legBones: ['大腿骨往外斜一點，所以站起來走路會左右搖。', '黑猩猩可以用兩隻腳走，可是走不久。', 'Its legs angle outward, so it rocks from side to side when it walks upright.', 'Chimps can walk on two legs, but not for long.'],
    windpipe: ['空氣從這裡進到肺裡面。黑猩猩會先小聲「呼呼」，越叫越大聲。', '按「叫一聲」聽聽看。', 'Air goes down here to the lungs. A chimp starts with soft hoots that get louder and louder.', 'Press Call to hear.'],
    baby: ['剛出生大約 2 公斤，比人的寶寶還小。牠會緊緊抱住媽媽，掛在肚子上。', '小黑猩猩也會被搔癢，還會笑。', 'A newborn weighs about 2 kg, less than a human baby. It clings tightly to its mom’s belly.', 'Baby chimps like being tickled, and they laugh!'],
  },
};
export const kindText = (base, id, kind) => {
  const o = OVER[kind]?.[id];
  const b = kind === 'chimp' && base.hand ? {...base, name: base.hand[0], en: base.hand[1]} : kind === 'eleph' && base.nail ? {...base, name: base.nail[0], en: base.nail[1]} : base;
  return o ? {...b, say: o[0], fact: o[1], sayEn: o[2], factEn: o[3]} : b;
};
