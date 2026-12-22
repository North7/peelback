// 恐龍：部位說明。2026-12-22 逐條查證，數字一律寫「大約」，來源（擇要）：
//   身長、體重、年代：倫敦自然史博物館 Dino Directory、維基百科各條目引用的論文；腕龍的脖子照近親長頸巨龍（Giraffatitan）
//   暴龍走路大約時速 4.6 公里：van Bijlert 2021（PMC8059583）；咬力只寫「數一數二」，因為每篇算出來差很多；還沒找到蛋：Funston 2021
//   三角龍最小頭骨 38 公分：Goodwin 2006；額角大約 1 公尺；前腳五趾、後腳四趾
//   劍龍骨板 17–22 片、交錯兩排、尾刺 4 根朝側面；腦不到 80 公克；「屁股有第二個腦」是錯的
//   伶盜龍手臂的羽根瘤：Turner 2007（AMNH）；鐮刀爪用來按住，不是劃開：Fowler 2011（PMC3237572）；沒有一群一起打獵的證據，不要寫
//   恐爪龍抱蛋、藍綠色蛋：Wiemann 2018；泰坦巨龍圓蛋 12–15 公分：Hechenleitner 2021
//   甲龍頭骨 64.5 × 74.5 公分、尾槌寬大約 50 公分、一天大約 60 公斤植物：Arbour 2009、Mallon 2017（PMC2726940）
//   閉著嘴發出低沉的聲音：Riede 2016；尾巴的肌肉把腿往後拉：Persons & Currie 2010；四個房間的心臟是照鳥和鱷魚推測的
//   氣囊：蜥臀類（暴龍、腕龍、伶盜龍）骨頭上有證據。胃石磨食物有爭議，不要寫
//   植物：莫里遜地層（美國國家公園署）沒有花、沒有草；地獄溪有開花的樹。都不能畫草地
// 顏色、叫聲沒有人知道，一律寫「科學家猜的」。骨頭照博物館骨架照片，內臟照鳥和鱷魚簡化。
import {kindText} from './kinds.js';

// hand：兩隻腳走路的叫「手」，四隻腳走路的叫「前腳」
const P = (name, en, say, fact, sayEn, factEn, hand) => ({name, en, say, fact, sayEn, factEn, ...(hand && {hand})});
export const PARTS = {
  head: P('頭', 'head', '頭裡面有腦袋、眼睛和鼻子。', '六種恐龍的頭都不一樣，換一隻看看。', 'The head holds the brain, eyes and nose.', 'All six have different heads. Try another one.'),
  eyes: P('眼睛', 'eyes', '恐龍的眼睛和鳥一樣，看得到很多顏色。', '等一下，牠會眨眼睛。', 'Like birds, dinosaurs could probably see many colors.', 'Wait a moment. It will blink!'),
  mouth: P('嘴巴裡面', 'inside the mouth', '嘴巴裡面有舌頭，把食物推到喉嚨。', '大部分恐龍的舌頭應該不能伸出來，和鱷魚一樣。', 'The tongue pushes food toward the throat.', 'Most dinosaurs probably couldn’t stick out their tongues, just like crocodiles.'),
  back: P('背', 'back', '皮膚上有一顆一顆的小鱗片，摸起來粗粗的。', '真正的顏色沒有人知道，這是科學家猜的。', 'The skin was covered in little bumpy scales.', 'Nobody knows the real colors. These are a guess.'),
  belly: P('肚子', 'belly', '肚子的皮膚顏色比較淺，裡面裝著心臟、胃和腸子。', '現在很多動物也是背深深的、肚子淺淺的，比較不容易被發現。', 'The belly was probably paler. The heart, stomach and gut are inside.', 'Many animals today have dark backs and pale bellies. It makes them harder to spot.'),
  tail: P('尾巴', 'tail', '尾巴不會拖在地上，走路的時候抬起來，左右擺。', '看看後面的腳印，中間沒有尾巴的線。', 'The tail didn’t drag. It was held up and swung from side to side.', 'Look at the footprints: there’s no tail line in the middle.'),
  legs: P('後腳', 'back legs', '後腳很有力，撐起大部分的體重。', '恐龍的腳在身體正下面，不像蜥蜴往旁邊伸。', 'The strong back legs carried most of the weight.', 'Dinosaur legs were right under the body, not out to the side like a lizard’s.', ['腳', 'legs']),
  arms: P('前腳', 'front legs', '前腳幫忙撐住前面的身體。', '數數看，有幾根腳趾？', 'The front legs held up the front of the body.', 'Can you count the toes?', ['手', 'arms']),
  horns: P('角', 'horns', '眼睛上面兩根長長的角，大約 1 公尺，鼻子上還有一根短的。', '三根角，所以叫三角龍。', 'Two long horns above the eyes, about 1 meter each, and a short one on the nose.', 'Triceratops means “three-horned face”.'),
  frill: P('頭盾', 'frill', '頭後面這一大片是骨頭，像一面盾牌，保護脖子。', '也可能是用來打招呼、讓別的三角龍認出牠。', 'This big sheet of bone behind the head protected the neck, like a shield.', 'It may also have helped them show off and recognize each other.'),
  plates: P('骨板', 'plates', '背上有兩排骨板，一左一右錯開，大約 18 片，最大的大約 1 公尺。', '可能用來讓別的劍龍看，也可能幫忙散熱。', 'Two rows of plates, set left, right, left, right. There were about 18, and the biggest was about 1 meter.', 'They may have been for showing off, or for cooling down.'),
  spikes: P('尾刺', 'tail spikes', '尾巴尖端有四根刺，每一根大約 60 到 90 公分，往旁邊伸出去。', '科學家找到一隻異特龍的骨頭，上面有尾刺刺的洞。', 'Four spikes, each about 60 to 90 cm long, stuck out sideways.', 'Scientists found an Allosaurus bone with a hole made by one of these spikes.'),
  feathers: P('羽毛', 'feathers', '手臂和尾巴有長長的羽毛，和鳥的羽毛很像。', '可能用來保暖、孵蛋，或是漂漂亮亮給別人看。', 'Long feathers on the arms and tail were a lot like a bird’s.', 'They may have been for warmth, for covering eggs, or for showing off.'),
  sickle: P('鐮刀爪', 'sickle claws', '第二根腳趾上有一支大爪子，大約 6.5 公分，彎彎的像鐮刀。', '走路的時候翹起來，才不會磨鈍。', 'The second toe had a big curved claw, about 6.5 cm long.', 'It held the claw up when walking, to keep it sharp.'),
  armor: P('盔甲', 'armor', '背上一塊一塊的是骨頭，外面包著硬硬的皮，像穿著盔甲。', '有的大、有的小，大的像盤子。', 'These lumps are bone, covered with tough skin, like a suit of armor.', 'Some are small. Some are as big as plates.'),
  club: P('尾槌', 'tail club', '尾巴最後面是一大塊骨頭，寬大約 50 公分，甩起來可以打斷骨頭。', '和電視的遙控器比比看，大約是三支接起來那麼寬。', 'The end of the tail is a big lump of bone about 50 cm wide. A swing could break bones.', 'That’s as wide as about three TV remotes in a row.'),
  baby: P('恐龍寶寶', 'baby dinosaur', '恐龍都是從蛋裡面出來的。', '寶寶的頭和眼睛比較大，尾巴比較短。', 'All dinosaurs hatched from eggs.', 'Babies had bigger heads and eyes, and shorter tails.'),

  backMuscle: P('背肌', 'back muscles', '背上長長的肌肉，讓身體不會往下垂。', '你坐直的時候，也在用背上的肌肉。', 'Long muscles along the back kept the body from sagging.', 'You use your back muscles too when you sit up straight.'),
  tailMuscle: P('尾巴的肌肉', 'tail muscles', '尾巴裡有一條好大的肌肉，連到大腿，把腳用力往後拉，讓牠往前走。', '所以恐龍的尾巴前面才會那麼粗。', 'A huge muscle in the tail pulled the leg back and pushed the dinosaur forward.', 'That’s why the tail is so thick near the body.'),
  neckMuscle: P('脖子的肌肉', 'neck muscles', '脖子的肌肉把頭抬起來、低下去、轉過去。', '轉轉頭，你也用到脖子的肌肉了。', 'Neck muscles raise the head, lower it and turn it.', 'Turn your head. You just used yours!'),
  bellyMuscle: P('肚子的肌肉', 'belly muscles', '這片肌肉包著肚子，把裡面的東西托住。', '笑得很大聲的時候，你的肚子也會動一動。', 'This sheet of muscle wraps the belly and holds everything in.', 'When you laugh out loud, your belly muscles move, too.'),
  thighMuscle: P('大腿的肌肉', 'thigh muscles', '大腿的肌肉又粗又大，站起來、走路都靠它。', '摸摸你的大腿，用力踩地板，會變硬喔。', 'Thick thigh muscles did the work of standing and walking.', 'Touch your thigh and push the floor. It gets hard!'),
  calfMuscle: P('小腿的肌肉', 'calf muscles', '小腿的肌肉把腳跟往上拉，讓腳用力推地。', '踮腳尖的時候，你也在用它。', 'Calf muscles pull the heel up so the foot can push off.', 'You use yours when you stand on tiptoe.'),
  armMuscle: P('前腳的肌肉', 'front leg muscles', '從肩膀連到前腳的肌肉，讓前腳可以往前、往後動。', '舉起手，摸摸肩膀，就是這裡。', 'These muscles run from the shoulder and move the front legs.', 'Raise your arm and touch your shoulder. It’s right there.', ['手的肌肉', 'arm muscles']),
  jawMuscle: P('咬東西的肌肉', 'jaw muscles', '這塊肌肉把下巴往上拉，就可以咬東西。', '手放在臉旁邊咬一咬，你也摸得到。', 'This muscle pulls the lower jaw up to bite.', 'Touch your cheek and bite down. You can feel yours.'),

  skull: P('頭骨', 'skull', '頭骨保護腦袋，上面有大大的洞，放眼睛和肌肉，也讓頭輕一點。', '找找看，哪一個洞是放眼睛的？', 'The skull protects the brain. Big holes make room for eyes and muscles, and keep it light.', 'Which hole is for the eye?'),
  jaw: P('下巴的骨頭', 'lower jaw', '下巴的骨頭上下動，嘴巴就會張開、閉起來。', '你講話的時候，下巴也一直在動。', 'The lower jaw moves up and down to open and close the mouth.', 'Yours moves all the time when you talk.'),
  teeth: P('牙齒', 'teeth', '牙齒掉了，會再長新的，一輩子一直換。', '看牙齒就知道牠吃什麼：尖尖的吃肉，平平的吃植物。', 'When a tooth fell out, a new one grew. It happened all their lives.', 'Teeth tell you what it ate: sharp for meat, flat for plants.'),
  neckBones: P('頸椎', 'neck bones', '脖子的骨頭一節一節接起來，所以可以彎。', '人的脖子有 7 節骨頭。', 'Neck bones join one after another, so the neck can bend.', 'People have 7 neck bones.'),
  spine: P('脊椎', 'backbone', '脊椎從脖子一直連到尾巴，像一座橋，撐住整個身體。', '摸摸自己的背中間，一顆一顆的就是脊椎。', 'The backbone runs from neck to tail and holds up the body like a bridge.', 'Feel the middle of your own back: those bumps are your backbone.'),
  tailBones: P('尾巴骨', 'tail bones', '尾巴裡有好幾十節骨頭，越後面越小。', '數數看，你可以數到幾節？', 'The tail has dozens of bones that get smaller toward the tip.', 'How many can you count?'),
  ribs: P('肋骨', 'ribs', '肋骨一根一根圍成籠子，保護裡面的心臟和肺。', '吸一口氣，摸摸旁邊，你的肋骨也會動。', 'The ribs form a cage that protects the heart and lungs.', 'Take a breath and feel your side. Your ribs move, too.'),
  gastralia: P('腹肋', 'belly ribs', '肚子下面還有一排細細的骨頭，幫忙托住肚子，也幫忙呼吸。', '人沒有這種骨頭，鱷魚有。', 'A row of thin bones under the belly helped hold it up, and helped with breathing.', 'People don’t have these. Crocodiles do.'),
  shoulder: P('肩胛骨', 'shoulder blades', '長長扁扁的這一片是肩胛骨，把前腳和身體連在一起。', '把手往後伸，你的背上也有兩片會動。', 'This long flat bone joins the front leg to the body.', 'Move your arms back. You have two of these on your back.'),
  armBones: P('前腳的骨頭', 'front leg bones', '上面一根粗的，下面兩根細的，最後是腳趾的骨頭。', '你的手臂也是上面一根、下面兩根。', 'One thick bone on top, two thinner ones below, then the toes.', 'Your arm is the same: one on top, two below.', ['手的骨頭', 'arm bones']),
  hips: P('骨盆', 'hips', '骨盆把脊椎和兩隻後腳連在一起，身體的重量都壓在這裡。', '科學家看骨盆的形狀，把恐龍分成兩大群。', 'The hips join the backbone to the back legs and carry the body’s weight.', 'Scientists sort dinosaurs into two big groups by the shape of the hips.'),
  legBones: P('腿骨', 'leg bones', '最上面的大腿骨最粗。腳跟抬得高高的，用腳趾走路。', '看起來像往後彎的膝蓋，其實是腳跟。', 'The thigh bone is the thickest. The heel is up in the air, and it walks on its toes.', 'What looks like a backward knee is really the heel.'),

  brain: P('腦袋', 'brain', '腦袋藏在頭骨最裡面，管看東西、聞味道和走路。', '和身體比起來，恐龍的腦袋都不大。', 'The brain sits deep in the skull. It’s in charge of seeing, smelling and walking.', 'Compared with their bodies, dinosaur brains were small.'),
  windpipe: P('氣管', 'windpipe', '空氣從這裡進到肺裡面。', '恐龍怎麼叫？科學家猜，可能閉著嘴，發出低低的聲音。按「叫一聲」聽聽看。', 'Air goes down here to the lungs.', 'What did dinosaurs sound like? Scientists think some made deep sounds with their mouths closed. Press Call to hear.'),
  gullet: P('食道', 'gullet', '吃下去的東西，從這裡滑到胃裡面。', '你吞口水的時候，也會用到食道。', 'Food slides down here to the stomach.', 'You use yours every time you swallow.'),
  lungs: P('肺', 'lungs', '肺吸進空氣，把氧氣交給血液。', '吸一口氣，憋住，數數看你可以數到幾？', 'The lungs breathe in air and pass the oxygen to the blood.', 'Take a breath and hold it. How high can you count?'),
  airSacs: P('氣囊', 'air sacs', '身體裡有像氣球的氣囊，讓呼吸更有力，身體也比較輕。', '現在的鳥也有氣囊。', 'Balloon-like air sacs made breathing stronger and the body lighter.', 'Birds today have them, too.'),
  heart: P('心臟', 'heart', '心臟一直把血送到全身。', '科學家看鳥和鱷魚，猜恐龍的心臟也有四個房間。', 'The heart pumps blood around the body.', 'Birds and crocodiles have hearts with four rooms, so dinosaurs probably did, too.'),
  liver: P('肝臟', 'liver', '肝臟像身體裡的小工廠，把吃下去的東西整理好。', '人的身體裡也有肝臟，在右邊肋骨的下面。', 'The liver is like a small factory that sorts out what you eat.', 'You have a liver too, under your ribs on the right side.'),
  stomach: P('胃', 'stomach', '胃把吃下去的東西變得軟軟爛爛的。', '肚子餓的時候咕嚕咕嚕叫，就是胃和腸子在動。', 'The stomach makes food soft and mushy.', 'When you’re hungry and your tummy rumbles, that’s your stomach and gut moving.'),
  gut: P('腸子', 'intestines', '腸子彎彎繞繞的，把食物裡的營養吸進身體裡。', '吃植物的恐龍，腸子比較大，因為葉子很難消化。', 'The intestines twist and turn, soaking up the goodness from food.', 'Plant-eaters had bigger guts, because leaves are hard to digest.'),
};
export const partText = (id, kind) => kindText(PARTS[id], id, kind);
