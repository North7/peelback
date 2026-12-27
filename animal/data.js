// 四種動物：部位說明。2026-12-27 查證，數字一律寫「大約」，來源（擇要）：
//   北極熊：肩高、站高 美國國家公園署 nps.gov/subjects/bears/polar-bears.htm；42 顆牙、掌寬約 30 公分 bear.org、plumptonparkzoo.org；毛透明中空、皮膚黑、脂肪最厚約 11.5 公分 Briggs（Taylor & Francis）、wwf.ca；剛出生約 30 公分、450–680 公克 seaworld.org
//   水豚：身長、肩高、體重、20 顆牙、前四後三趾、盲腸 capybaramag.com；水裡待約 5 分鐘 nhm.ac.uk、nationalgeographic.com；一天約 3 公斤草、一胎平均約 5 隻 animals.sandiegozoo.org、ielc.libguides.com；會吹口哨、喀喀、汪汪 Barros 等人（doi 10.1590/1519-6984.25212）
//   非洲象：公的肩高約 3.2 公尺、約 6 公噸 維基百科；剛出生約 100 公斤 animaldiversity.org；一天約 75–150 公斤 sandiegozoo.org；換牙約六次、心臟約 12–28 公斤（寫大約 20）sanparks.org、globalelephants.org；象鼻約 4 萬條肌肉（另一篇數到約 9 萬束）PMC12715207、PMC10250425；腳底脂肪墊 seaworld.org
//   黑猩猩：站高約 150 公分、公約 40 公斤、母約 30 公斤 維基百科 Common chimpanzee；32 顆牙 sfzoodocents.org；剛出生約 1.9 公斤、頭到屁股約 0.9 公尺 sandiegozoo.org；敲樹根的聲音可以傳超過 1 公里、每隻節奏不同 st-andrews.ac.uk；用樹枝釣白蟻 discovermagazine.com
// 沒有把握的不寫數字：聞得到多遠的海豹、各種動物的肋骨幾對、大象趾甲幾片（每份資料不同）。
import {kindText} from './kinds.js';

// hand：黑猩猩叫「手」；nail：大象的叫「趾甲」
const P = (name, en, say, fact, sayEn, factEn, x) => ({name, en, say, fact, sayEn, factEn, ...x});
export const PARTS = {
  head: P('頭', 'head', '頭裡面有腦袋、眼睛和鼻子。', '點一下眼睛和耳朵，再看看牠的臉。', 'The head holds the brain, eyes and nose.', 'Tap the eyes and ears, then look at its face.'),
  eyes: P('眼睛', 'eyes', '眼睛讓牠看得到四周。', '等一下，牠會眨眼睛。', 'Eyes let it see what’s around.', 'Wait a moment. It will blink!'),
  ears: P('耳朵', 'ears', '耳朵用來聽聲音，也會動來動去。', '摸摸你的耳朵，你會動耳朵嗎？', 'Ears are for listening, and they move, too.', 'Touch your ears. Can you wiggle them?'),
  mouth: P('嘴巴裡面', 'inside the mouth', '嘴巴裡面有舌頭，把食物推到喉嚨。', '點「牙齒」，看看牠吃什麼。', 'The tongue pushes food toward the throat.', 'Tap the teeth to find out what it eats.'),
  trunk: P('象鼻', 'trunk', '長長的鼻子，可以聞、喝水、拿東西。', '按「噴水」看看。', 'A long nose that can smell, drink and grab.', 'Press Spray to see.'),
  tusks: P('象牙', 'tusks', '長長的象牙其實是牙齒。', '用來挖土、剝樹皮。', 'Tusks are really long teeth.', 'They dig and peel bark.'),
  back: P('背', 'back', '背上的皮膚和毛，保護身體。', '拉近一點，看看牠的毛。', 'The skin and fur on its back protect the body.', 'Zoom in to see its fur.'),
  belly: P('肚子', 'belly', '肚子裡面裝著胃和腸子。', '呼吸的時候，肚子會一上一下。', 'The stomach and gut are inside the belly.', 'It goes up and down as it breathes.'),
  tail: P('尾巴', 'tail', '尾巴長在身體最後面。', '摸摸你的屁股上面，你有沒有尾巴？', 'The tail is at the very back.', 'Feel above your bottom. Do you have a tail?'),
  legs: P('後腳', 'back legs', '後腳用力推地，讓身體往前走。', '按「走路」看看。', 'The back legs push off the ground to move forward.', 'Press Walk to see.', {hand: ['腳', 'legs']}),
  arms: P('前腳', 'front legs', '前腳幫忙撐住前面的身體。', '數數看，有幾根腳趾？', 'The front legs hold up the front of the body.', 'Can you count the toes?', {hand: ['手', 'arms']}),
  claws: P('爪子', 'claws', '爪子長在腳趾的最前面。', '你的手指前面長的是指甲。', 'Claws grow at the tips of the toes.', 'Your fingers have nails.', {hand: ['指甲', 'nails'], nail: ['趾甲', 'toenails']}),
  baby: P('寶寶', 'baby', '寶寶的頭和眼睛看起來比較大。', '寶寶都要喝媽媽的奶。', 'Babies have big heads and big eyes.', 'They all drink their mother’s milk.'),

  fat: P('脂肪', 'fat', '皮膚下面有一層厚厚的脂肪，最厚大約 11 公分，像穿著一件大外套。', '脂肪也讓牠比較容易浮在水上。', 'Under the skin is a thick layer of fat, up to about 11 cm. It’s like a big coat.', 'Fat also helps it float.'),
  backMuscle: P('背肌', 'back muscles', '背上長長的肌肉，讓身體不會往下垂。', '你坐直的時候，也在用背上的肌肉。', 'Long muscles along the back keep the body from sagging.', 'You use your back muscles too when you sit up straight.'),
  neckMuscle: P('脖子的肌肉', 'neck muscles', '脖子的肌肉把頭抬起來、低下去、轉過去。', '轉轉頭，你也用到脖子的肌肉了。', 'Neck muscles raise the head, lower it and turn it.', 'Turn your head. You just used yours!'),
  bellyMuscle: P('肚子的肌肉', 'belly muscles', '這片肌肉包著肚子，把裡面的東西托住。', '笑得很大聲的時候，你的肚子也會動一動。', 'This sheet of muscle wraps the belly and holds everything in.', 'When you laugh out loud, your belly muscles move, too.'),
  thighMuscle: P('大腿的肌肉', 'thigh muscles', '大腿的肌肉又粗又大，站起來、走路都靠它。', '摸摸你的大腿，用力踩地板，會變硬喔。', 'Thick thigh muscles do the work of standing and walking.', 'Touch your thigh and push the floor. It gets hard!'),
  calfMuscle: P('小腿的肌肉', 'calf muscles', '小腿的肌肉把腳跟往上拉，讓腳用力推地。', '踮腳尖的時候，你也在用它。', 'Calf muscles pull the heel up so the foot can push off.', 'You use yours when you stand on tiptoe.'),
  armMuscle: P('前腳的肌肉', 'front leg muscles', '從肩膀連到前腳的肌肉，讓前腳可以往前、往後動。', '舉起手，摸摸肩膀，就是這裡。', 'These muscles run from the shoulder and move the front legs.', 'Raise your arm and touch your shoulder. It’s right there.', {hand: ['手的肌肉', 'arm muscles']}),
  jawMuscle: P('咬東西的肌肉', 'jaw muscles', '這塊肌肉把下巴往上拉，就可以咬東西。', '手放在臉旁邊咬一咬，你也摸得到。', 'This muscle pulls the lower jaw up to bite.', 'Touch your cheek and bite down. You can feel yours.'),
  trunkMuscle: P('象鼻的肌肉', 'trunk muscles', '象鼻裡面全部都是肌肉，大約有 4 萬條，所以可以往任何方向彎。', '你的舌頭也沒有骨頭，全部是肌肉。', 'The trunk is all muscle, with about 40,000 of them, so it can bend any way it likes.', 'Your tongue has no bones either. It’s all muscle.'),

  skull: P('頭骨', 'skull', '頭骨保護腦袋，還有大大的洞放眼睛。', '找找看，哪一個洞是放眼睛的？', 'The skull protects the brain, with big holes for the eyes.', 'Which hole is for the eye?'),
  jaw: P('下巴的骨頭', 'lower jaw', '下巴的骨頭上下動，嘴巴就會張開、閉起來。', '你講話的時候，下巴也一直在動。', 'The lower jaw moves up and down to open and close the mouth.', 'Yours moves all the time when you talk.'),
  teeth: P('牙齒', 'teeth', '看牙齒就知道牠吃什麼：尖尖的吃肉，平平的吃植物。', '照照鏡子，你的牙齒是尖的，還是平的？', 'Teeth tell you what it eats: sharp for meat, flat for plants.', 'Look in a mirror. Are yours sharp or flat?'),
  neckBones: P('頸椎', 'neck bones', '脖子的骨頭一節一節接起來，所以可以彎。', '北極熊、卡皮巴拉、大象、黑猩猩，還有你，脖子都是 7 節骨頭。', 'Neck bones join one after another, so the neck can bend.', 'A polar bear, a capybara, an elephant, a chimp and you all have 7 neck bones.'),
  spine: P('脊椎', 'backbone', '脊椎從脖子一直連到屁股，像一座橋，撐住整個身體。', '摸摸自己的背中間，一顆一顆的就是脊椎。', 'The backbone runs from neck to hips and holds up the body like a bridge.', 'Feel the middle of your own back: those bumps are your backbone.'),
  tailBones: P('尾巴骨', 'tail bones', '尾巴裡面也有一節一節的骨頭，越後面越小。', '數數看，你可以數到幾節？', 'There are bones in the tail, too, getting smaller toward the tip.', 'How many can you count?'),
  ribs: P('肋骨', 'ribs', '肋骨一根一根圍成籠子，保護裡面的心臟和肺。', '吸一口氣，摸摸旁邊，你的肋骨也會動。', 'The ribs form a cage that protects the heart and lungs.', 'Take a breath and feel your side. Your ribs move, too.'),
  shoulder: P('肩胛骨', 'shoulder blades', '扁扁的這一片是肩胛骨，把前腳和身體連在一起。', '把手往後伸，你的背上也有兩片會動。', 'This flat bone joins the front leg to the body.', 'Move your arms back. You have two of these on your back.'),
  armBones: P('前腳的骨頭', 'front leg bones', '上面一根粗的，下面兩根細的，最後是腳趾的骨頭。', '你的手臂也是上面一根、下面兩根。', 'One thick bone on top, two thinner ones below, then the toes.', 'Your arm is the same: one on top, two below.', {hand: ['手的骨頭', 'arm bones']}),
  hips: P('骨盆', 'hips', '骨盆把脊椎和兩隻後腳連在一起。', '手插腰，摸到硬硬的地方，就是你的骨盆。', 'The hips join the backbone to the back legs.', 'Put your hands on your hips. That hard part is yours.'),
  legBones: P('腿骨', 'leg bones', '最上面的大腿骨，是身體裡很粗、很長的一根骨頭。', '找找看，哪裡是膝蓋，哪裡是腳跟？', 'The thigh bone at the top is one of the biggest bones in the body.', 'Can you find the knee and the heel?'),

  footPad: P('腳底的軟墊', 'foot cushion', '腳跟下面有一大塊軟軟的墊子，踩下去會變寬，走路就很安靜。', '像不像穿著氣墊鞋？', 'A big soft cushion sits under the heel. It spreads out with each step, so elephants walk quietly.', 'It’s like wearing cushioned shoes!'),
  brain: P('腦袋', 'brain', '腦袋藏在頭骨裡面，管看東西、聞味道、走路，還有記事情。', '敲敲頭，硬硬的頭骨在保護你的腦袋。', 'The brain sits inside the skull. It’s in charge of seeing, smelling, walking and remembering.', 'Tap your head: your hard skull is protecting your brain.'),
  windpipe: P('氣管', 'windpipe', '空氣從這裡進到肺裡面。', '按「叫一聲」聽聽看。', 'Air goes down here to the lungs.', 'Press Call to hear.'),
  gullet: P('食道', 'gullet', '吃下去的東西，從這裡滑到胃裡面。', '你吞口水的時候，也會用到食道。', 'Food slides down here to the stomach.', 'You use yours every time you swallow.'),
  lungs: P('肺', 'lungs', '肺吸進空氣，把氧氣交給血液。', '吸一口氣，憋住，數數看你可以數到幾？', 'The lungs breathe in air and pass the oxygen to the blood.', 'Take a breath and hold it. How high can you count?'),
  heart: P('心臟', 'heart', '心臟一直把血送到全身，裡面有四個房間。', '你的心臟也有四個房間。手放在胸口，感覺得到嗎？', 'The heart pumps blood around the body. It has four rooms.', 'So does yours. Put your hand on your chest. Can you feel it?'),
  liver: P('肝臟', 'liver', '肝臟像身體裡的小工廠，把吃下去的東西整理好。', '人的身體裡也有肝臟，在右邊肋骨的下面。', 'The liver is like a small factory that sorts out what you eat.', 'You have a liver too, under your ribs on the right side.'),
  stomach: P('胃', 'stomach', '胃把吃下去的東西變得軟軟爛爛的。', '肚子餓的時候咕嚕咕嚕叫，就是胃和腸子在動。', 'The stomach makes food soft and mushy.', 'When you’re hungry and your tummy rumbles, that’s your stomach and gut moving.'),
  gut: P('腸子', 'intestines', '腸子彎彎繞繞的，把食物裡的營養吸進身體裡。', '吃植物的動物，腸子通常比較長，因為草和葉子很難消化。', 'The intestines twist and turn, soaking up the goodness from food.', 'Plant-eaters usually have longer guts, because grass and leaves are hard to digest.'),
  cecum: P('盲腸', 'cecum', '盲腸在小腸和大腸中間，像一個袋子，幫忙消化植物。', '吃越多草的動物，盲腸通常越大。', 'The cecum is a bag between the small and large intestines that helps digest plants.', 'Animals that eat lots of grass usually have a bigger one.'),
  kidneys: P('腎臟', 'kidneys', '兩顆腎臟把血洗乾淨，不要的水變成尿尿。', '你也有兩顆，在背的下面。', 'Two kidneys clean the blood and turn extra water into pee.', 'You have two as well, low in your back.'),
};
export const partText = (id, kind) => kindText(PARTS[id], id, kind);
