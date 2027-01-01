/**
 * 文言。日本語が正・英語は自然な英語で必ず足す（型が Copy なので 片方だけだと build が落ちる）。
 * 決まり: 正しい / まちがい と言わない・負けや放置を責めない・上達を約束しない・「子ども向け」と書かない。
 * 数（14 の姿・6 つの大会・30 チーム・8 人の仲間・レジェンドリーグの 10 段と ごほうび 5 つ）は アプリの公開中の版（1.6.0）の事実。
 */
import type { AceType, Sex } from './site';

export type Lang = 'ja' | 'en';
type T3<T> = [T, T, T];

export interface Copy {
  meta: { title: string; description: string; ogAlt: string };
  skip: string;
  lang: { label: string; href: string; code: Lang };
  store: { main: string; short: string; note: string };
  hud: { lv: string; speed: string; technique: string; power: string; soundOn: string; soundOff: string; skipLevel: string; scroll: string; aria: string };
  hero: { h1: string[]; lead: string; who: string; pick: string; boy: string; girl: string; tap: string; click: string; forms: string; challenge: string; challengeGo: string };
  meal: { tag: string; h: string; p: string; foods: [string, string, string, string]; yum: string; app: string };
  train: { tag: string; h: string; p: string; menus: T3<string>; left: string; done: string; app: string };
  evo1: { tag: string; h: string; attacker: string; allround: string; p: string };
  choice: { tag: string; h: string; p: string; opts: T3<{ label: string; good: string; care: string }>; good: string; care: string; app: string };
  team: { tag: string; h: string; p: string; call: string; called: string; app: string };
  evo2: { tag: string; h: string; because: string; p: string };
  cup: { tag: string; h: string; p: string; leagues: string[]; go: string };
  pk: { h: string; p: string; left: string; center: string; right: string; tap: string; click: string; goal: string; saved: string; shot: string; end: string[]; again: string; next: string; vs: string; win: string; draw: string; lose: string; aria: string };
  card: { h: string; p: string; name: string; post: string; save: string; again: string; saved: string; hold: string; failed: string; stay: string; note: string; aria: string; tilt: string; trace: string; tilting: string; traceOnly: string };
  types: Record<AceType, { name: string; short: string; noun: string; line: string }>;
  names: Record<Sex, string>;
  ui: {
    reasonTrain: string; reasonChoice: string; reasonFast: string; reasonFeint: string; reasonKick: string; reasonEven: string; reasonAuto: string;
    titles: Record<'pk' | 'kick' | 'feint' | 'hurry' | 'slow' | 'eat' | 'plain', string>;
    titleJoin: string;
    ep: { dist: string; kick: string; eat: string; logo: string; time: string };
    share: string; cardPk: string; cardDist: string; cardLv: string; times: string;
  };
  app: {
    h: string; p: string;
    zukan: { h: string; p: string; names: string[]; tap: string; click: string };
    garden: { h: string; p: string; opts: string[]; aria: string };
    match: { h: string; p: string; alt: string };
    cup: { h: string; p: string; alt: string };
    legend: { h: string; p: string; win: string; again: string; start: string; up: string; gift: string; top: string; gifts: [string, string, string, string, string]; aria: string };
    note: { h: string; p: string; alt: string };
    pack: { h: string; p: string; names: string[] };
  };
  none: { h: string; words: string[]; end: string; p: string };
  end: { h: string; p: string; qr: string; bye: string };
  foot: { privacy: string; note: string; fonts: string };
  friend: { title: string; description: string; h: string; p: string; duel: string; grow: string };
}

export const COPY: Record<Lang, Copy> = {
  ja: {
    meta: {
      title: 'スクロールすると、選手が育つサイト。｜サカモン SCMON',
      description: '下へスクロールするだけ。ドット絵のサッカー選手が走って、練習して、あなたの育て方で4タイプに進化します。最後はPK。iPhoneの育成ゲーム「サカモン SCMON」の公式サイト。',
      ogAlt: 'サカモンのロゴと、4タイプに進化したドット絵のサッカー選手たち',
    },
    skip: '本文へ',
    lang: { label: 'English', href: 'en/', code: 'en' },
    store: { main: 'App Store で無料で遊ぶ', short: '無料で遊ぶ', note: 'iPhone・iOS 18 以降' },
    hud: { lv: 'Lv', speed: 'スピード', technique: 'テクニック', power: 'パワー', soundOn: '音を出す', soundOff: '音を消す', skipLevel: 'アプリの紹介へ', scroll: '下へスクロール', aria: '育ちぐあい' },
    hero: {
      h1: ['スクロールすると、', '選手が育つサイト。'],
      lead: '育て方で、4タイプに進化。',
      who: 'あなたは、だれになる？',
      pick: '主人公', boy: '男の子', girl: '女の子',
      tap: 'タップした所へ、シュート', click: 'クリックした所へ、シュート',
      forms: 'まだ姿の見えない、4人のエース',
      challenge: '挑戦状：{type}・PK {pk}/5',
      challengeGo: 'すぐPKで勝負',
    },
    meal: {
      tag: '食卓', h: 'まずは、ごはん。', p: 'どれを食べる？',
      foods: ['おにぎり', 'カレー', 'バナナ', '牛乳'], yum: '{food}、おいしい！',
      app: 'アプリでは、おなか・げんき・きれい・やる気の4つのハートで、ようすがひと目で分かります。',
    },
    train: {
      tag: '校庭', h: 'なにを練習する？', p: '5回えらべます。これで、進化が変わる。',
      menus: ['はしる', 'パス', 'シュート'], left: 'あと{n}回', done: 'いい練習だった！',
      app: 'アプリでは5つの練習で、9つの能力がのびます。わざをひらめくことも。',
    },
    evo1: { tag: 'レベル10', h: 'ジュニアに進化！', attacker: 'アタッカー', allround: 'オールラウンド', p: '背がのびて、ユニフォームも変わった。' },
    choice: {
      tag: '公園', h: '相手が正面に1人。どうする？', p: '',
      opts: [
        { label: '広い所へ運ぶ', good: 'スペースがあれば、足の速さが生きる。', care: '大きくさわると、取られやすい。' },
        { label: '横の味方にパス', good: '味方が空いていれば、すぐ前へ進める。', care: '相手のいる所は、さけて出す。' },
        { label: 'しかける', good: '相手が1人なら、勝負していい。', care: '取られたら、すぐ追いかけよう。' },
      ],
      good: 'よさ', care: '気をつけること',
      app: '正解は、ひとつじゃない。アプリの試合でも、場面ごとに自分で決められます。',
    },
    team: {
      tag: 'スタジアム', h: '8人で、走る。', p: '仲間が合流しました。', call: '声をかける', called: 'おー！',
      app: 'チーム名もエンブレムも、並びも作戦も。ぜんぶ、あなたが決めます。',
    },
    evo2: { tag: 'レベル20', h: 'エースに進化！', because: '{reason}から、この姿に。', p: 'もう一度育てると、ちがうエースになるかも。' },
    cup: {
      tag: '大スタジアム', h: 'さあ、決勝。', p: '同点のまま、90分。ここからは、あなたが蹴る番です。',
      leagues: ['みどり地区リーグ', 'さくら市カップ', '県大会', '全国大会', '世界大会'], go: 'PK戦へ',
    },
    pk: {
      h: 'PK、5本勝負。', p: 'キーパーがどこへ飛ぶかは、だれにも分かりません。',
      left: '左', center: 'まん中', right: '右', tap: 'ゴールをタップして、シュート', click: 'ゴールをクリックして、シュート', goal: 'ゴール！', saved: 'ナイスセーブ！', shot: '{n}本目',
      end: ['ぜんぶ止められた。相手のキーパーがすごかった！', '1本決めた。その1本が、うれしい。', '2本決めた。いい勝負！', '3本決めた。ナイスシュート！', '4本も決めた。大活躍！', '5本ぜんぶ決めた！！'],
      again: 'もう一度蹴る', next: '選手カードを見る', vs: '相手の選手は {n}/5',
      win: 'あなたの勝ち！', draw: '引き分け。どっちもすごい！', lose: '相手の勝ち。いい勝負だった！',
      aria: 'PK戦',
    },
    card: {
      h: 'あなたの選手が、できました。', p: '遊び方が、そのまま残ったカードです。',
      name: '名前（8文字まで）', post: 'X に投稿', save: '画像を保存', again: 'もう一度、育てる', saved: '保存しました', hold: '画像を長押しすると、保存できます。', failed: '画像を作れませんでした。もう一度おしてください。', stay: '画像はこの端末の中だけで作られます。どこにも送られません。',
      note: 'このサイトの育ち方とPKは、サイト用の簡単なものです。アプリの計算とはちがいます。',
      aria: '{name}の選手カード。{type}、PK {pk}/5',
      tilt: 'スマホの傾きで動かす', trace: 'カードを指でなぞっても、動きます。', tilting: 'スマホを傾けてみてください。', traceOnly: 'カードを指でなぞると、動きます。',
    },
    types: {
      speed: { name: 'スピードタイプ', short: 'スピード', noun: 'スピードスター', line: '気づいたときには、もう前にいる。' },
      technique: { name: 'テクニックタイプ', short: 'テクニック', noun: 'ボールの魔術師', line: 'ボールが、足から離れない。' },
      power: { name: 'パワータイプ', short: 'パワー', noun: 'ストライカー', line: '迷ったら、打つ。' },
      balance: { name: 'バランスタイプ', short: 'バランス', noun: 'オールラウンダー', line: 'どこにいても、たよれる。' },
    },
    names: { boy: 'ハルト', girl: 'サクラ' },
    ui: {
      reasonTrain: '「{menu}」を{n}回えらんだ', reasonChoice: '「{menu}」をえらんだ', reasonFast: '速いスクロールで走りぬけた', reasonFeint: '{n}回も行ったり来たりした', reasonKick: 'ボールを{n}回けった', reasonEven: 'かたよらずに育った', reasonAuto: 'おまかせで育った',
      titles: { pk: 'はずさない', kick: 'けりまくる', feint: '行ったり来たりの', hurry: 'かけぬける', slow: 'じっくり育った', eat: 'よく食べる', plain: 'まっすぐな' },
      titleJoin: '{a}{b}',
      ep: { dist: 'スクロールで走った距離 {n}m', kick: 'けったボール {n}回', eat: '食べたごはん {n}回', logo: 'こわしたロゴ {n}回', time: '育てた時間 {n}' },
      share: 'スクロールしてたら、選手が育った。\n\n「{title}」{name}\n{type}・PK {pk}/5\n{ep}\n\nあなたは、だれになる？\n#サカモン',
      cardPk: 'PK', cardDist: '走った距離', cardLv: 'エース', times: '{n}回',
    },
    app: {
      h: 'ここまで、おためし。', p: '本物は、iPhoneの中にいます。',
      zukan: {
        h: '姿は、ぜんぶで14。', p: 'ちびっこからジュニア、エースへ。男の子と女の子で7つずつ。どの姿が上、ということはありません。',
        names: ['ちびっこ', 'ジュニア（アタッカー）', 'ジュニア（オールラウンド）', 'エース・スピードタイプ', 'エース・テクニックタイプ', 'エース・パワータイプ', 'エース・バランスタイプ'],
        tap: 'タップで見える', click: 'クリックで見える',
      },
      garden: { h: '庭には、天気と季節がある。', p: '朝、昼、夕方、夜。雨のち、にじ。お正月には門松も。', opts: ['朝', '夕方', '夜', '雨', '雪', 'にじ'], aria: '庭の天気を変える' },
      match: { h: '16人が、走る試合。', p: '奪って、つないで、ゴール前へ。「ドリブル」「裏へ走る」と声をかけても、見るだけでもいい。', alt: 'アプリの試合の画面。ゴールが決まった場面で、ピッチを両チームの選手が走っている' },
      cup: { h: '6つの大会、30のライバル。', p: '地区リーグから世界大会、その先のレジェンドリーグまで。無料のまま、最後の大会まで遊べます。', alt: 'アプリの大会の画面。トーナメント表とグループの順位' },
      legend: {
        h: '世界一の、その先へ。', p: '世界大会で優勝すると、「レジェンドリーグ」が開きます。優勝するたびに1段ずつ、全部で10段。負けても、段は下がりません。',
        win: '優勝して、1段のぼる', again: 'もう一度、1段目から', start: 'ごほうびは、段の上に。', up: '{n}段で優勝！', gift: '{n}段で優勝！ {name}', top: '10段まで優勝！ {name}',
        gifts: ['オレンジのユニフォーム', '羽のボールのエンブレム', 'ピンクのユニフォーム', 'ライオンのエンブレム', '王者のエンブレム'], aria: 'レジェンドリーグの10段と、ごほうび',
      },
      note: { h: 'コツは、ノートにたまる。', p: '公開されている指導の資料を参考にした、サッカーのコツ。読んでも、読まなくても。', alt: 'アプリのサッカーノートの画面。コツの一覧' },
      pack: { h: '仲間を、むかえる。', p: '買い切りの追加パックが3つ。育てて、チームに入れられます。なくても最後まで遊べます。', names: ['アユム', 'ミオ', 'ケンタ', 'リク', 'コウ', 'ハナ', 'ヒロ', 'アン'] },
    },
    none: { h: 'サカモンに、ないもの。', words: ['広告', 'アカウント登録', '定期購読', '負けたときの罰', '放っておいた罰'], end: 'いるのは、あなたの選手だけ。', p: 'オフラインで遊べて、データを集めません。何日か休んでも、選手はちゃんと待っています。' },
    end: { h: 'つづきは、iPhoneで。', p: '無料。買い切りの追加パックがあります。', qr: 'iPhoneのカメラで読みとる', bye: 'またね！' },
    foot: { privacy: 'プライバシーポリシー・お問い合わせ', note: 'このサイトは、Cookieも解析も使っていません。', fonts: '書体：DotGothic16・M PLUS Rounded 1c（SIL OFL）' },
    friend: {
      title: '{type}・PK {pk}/5 からの挑戦状｜サカモン', description: 'スクロールすると、選手が育つサイト。あなたは、だれになる？',
      h: '挑戦状が、とどいた。', p: '同じ5本で、勝負しよう。', duel: 'すぐPKで勝負', grow: '自分の選手を育てる',
    },
  },
  en: {
    meta: {
      title: 'Scroll, and a soccer player grows up. | Sakamon SCMON',
      description: 'Just scroll. A pixel-art soccer player runs, trains and evolves into one of four types depending on how you play. Then take the penalties. The official site of Sakamon SCMON for iPhone.',
      ogAlt: 'The Sakamon logo with four evolved pixel-art soccer players',
    },
    skip: 'Skip to content',
    lang: { label: '日本語', href: '', code: 'ja' },
    store: { main: 'Play free on the App Store', short: 'Play free', note: 'iPhone, iOS 18 or later. The game itself is in Japanese.' },
    hud: { lv: 'Lv', speed: 'Speed', technique: 'Skill', power: 'Power', soundOn: 'Sound on', soundOff: 'Sound off', skipLevel: 'Skip to the app', scroll: 'Scroll down', aria: 'Growth' },
    hero: {
      h1: ['Scroll, and a', 'player grows up.'],
      lead: 'How you play decides the evolution.',
      who: 'Who will you become?',
      pick: 'Your player', boy: 'Boy', girl: 'Girl',
      tap: 'Tap anywhere to shoot there', click: 'Click anywhere to shoot there',
      forms: 'Four aces, still in shadow',
      challenge: 'Challenge: {type}, {pk}/5 penalties',
      challengeGo: 'Kick now',
    },
    meal: {
      tag: 'Kitchen', h: 'First, eat.', p: 'What will it be?',
      foods: ['Rice ball', 'Curry', 'Banana', 'Milk'], yum: '{food}. So good!',
      app: 'In the app, four hearts show hunger, energy, cleanliness and motivation at a glance.',
    },
    train: {
      tag: 'School ground', h: 'What will you train?', p: 'Five picks. They decide the evolution.',
      menus: ['Run', 'Pass', 'Shoot'], left: '{n} left', done: 'Good session!',
      app: 'In the app, five kinds of training grow nine abilities, and sometimes spark a new move.',
    },
    evo1: { tag: 'Level 10', h: 'Evolved to Junior!', attacker: 'Attacker', allround: 'All-round', p: 'A little taller, and a new kit.' },
    choice: {
      tag: 'Park', h: 'One defender in front. What now?', p: '',
      opts: [
        { label: 'Carry it into space', good: 'With room ahead, your speed pays off.', care: 'A heavy touch is easy to steal.' },
        { label: 'Pass sideways', good: 'If a teammate is free, you move up at once.', care: 'Steer the ball away from opponents.' },
        { label: 'Take them on', good: 'One against one is worth a try.', care: 'If you lose it, chase right away.' },
      ],
      good: 'Good', care: 'Watch out',
      app: 'There is no single right answer. In the app you make these calls during matches too.',
    },
    team: {
      tag: 'Stadium', h: 'Eight, running together.', p: 'Your teammates are here.', call: 'Call out', called: 'Yeah!',
      app: 'Team name, crest, formation, tactics. All of it is up to you.',
    },
    evo2: { tag: 'Level 20', h: 'Evolved to Ace!', because: 'This form, because {reason}.', p: 'Raise another and you may meet a different ace.' },
    cup: {
      tag: 'Grand stadium', h: 'This is the final.', p: 'Ninety minutes, still level. Now it is your turn to kick.',
      leagues: ['Midori District League', 'Sakura City Cup', 'Prefecture Cup', 'National Cup', 'World Tournament'], go: 'To penalties',
    },
    pk: {
      h: 'Five penalties.', p: 'Nobody knows which way the keeper will dive.',
      left: 'Left', center: 'Middle', right: 'Right', tap: 'Tap the goal to shoot', click: 'Click the goal to shoot', goal: 'GOAL!', saved: 'What a save!', shot: 'Kick {n}',
      end: ['All five saved. What a keeper!', 'One in. That one feels great.', 'Two in. Good contest!', 'Three in. Nice shooting!', 'Four in. What a show!', 'All five!!'],
      again: 'Kick again', next: 'See your player card', vs: 'The other player: {n}/5',
      win: 'You win!', draw: 'A draw. Both brilliant!', lose: 'They win. Good contest!',
      aria: 'Penalty shootout',
    },
    card: {
      h: 'Meet your player.', p: 'A card made from the way you played.',
      name: 'Name (up to 8 characters)', post: 'Post on X', save: 'Save image', again: 'Raise another', saved: 'Saved', hold: 'Press and hold the image to save it.', failed: 'Could not make the image. Please try again.', stay: 'The image is made on this device and is not sent anywhere.',
      note: 'Growth and penalties on this site are a simplified version. The app works differently.',
      aria: 'Player card for {name}. {type}, {pk}/5 penalties',
      tilt: 'Move it by tilting', trace: 'You can also drag a finger across the card.', tilting: 'Tilt your phone to move the card.', traceOnly: 'Drag a finger across the card to move it.',
    },
    types: {
      speed: { name: 'Speed Type', short: 'Speed', noun: 'Speedster', line: 'Gone before you noticed.' },
      technique: { name: 'Technique Type', short: 'Technique', noun: 'Ball Wizard', line: 'The ball never leaves.' },
      power: { name: 'Power Type', short: 'Power', noun: 'Striker', line: 'When in doubt, shoot.' },
      balance: { name: 'Balance Type', short: 'Balance', noun: 'All-Rounder', line: 'Reliable anywhere.' },
    },
    names: { boy: 'Haruto', girl: 'Sakura' },
    ui: {
      reasonTrain: 'you picked “{menu}” {n} times', reasonChoice: 'you picked “{menu}”', reasonFast: 'you scrolled at full speed', reasonFeint: 'you doubled back {n} times', reasonKick: 'you kicked the ball {n} times', reasonEven: 'you kept things even', reasonAuto: 'you let it happen',
      titles: { pk: 'Never-Miss', kick: 'Trigger-Happy', feint: 'Back-and-Forth', hurry: 'Full-Throttle', slow: 'Slow-Grown', eat: 'Well-Fed', plain: 'Straight-Ahead' },
      titleJoin: '{a} {b}',
      ep: { dist: 'Ran {n} m by scrolling', kick: 'Kicked the ball {n} times', eat: 'Ate {n} times', logo: 'Smashed the logo {n} times', time: 'Raised in {n}' },
      share: 'I scrolled a website and a soccer player grew up.\n\n{name}, the {title}\n{type}, {pk}/5 penalties\n{ep}\n\nWho will you become?\n#Sakamon',
      cardPk: 'PK', cardDist: 'Distance', cardLv: 'Ace', times: '{n}',
    },
    app: {
      h: 'That was a taste.', p: 'The real one lives on your iPhone.',
      zukan: {
        h: 'Fourteen forms in all.', p: 'From kid to junior to ace, seven each for the boy and the girl. No form is better than another.',
        names: ['Kid', 'Junior (Attacker)', 'Junior (All-round)', 'Ace, Speed Type', 'Ace, Technique Type', 'Ace, Power Type', 'Ace, Balance Type'],
        tap: 'Tap to reveal', click: 'Click to reveal',
      },
      garden: { h: 'The garden has weather and seasons.', p: 'Morning, day, evening, night. Rain, then a rainbow. New Year pines in January.', opts: ['Morning', 'Evening', 'Night', 'Rain', 'Snow', 'Rainbow'], aria: 'Change the garden weather' },
      match: { h: 'Sixteen players on the move.', p: 'Win the ball, pass it on, break forward. Call out “Dribble” or “Run in behind”, or just watch.', alt: 'A match in the app: a goal has just been scored and both teams are running on the pitch' },
      cup: { h: 'Six competitions, 30 rivals.', p: 'From the district league to the world tournament, and the Legend League beyond. Free all the way to the last one.', alt: 'The competition screen in the app, with a bracket and group table' },
      legend: {
        h: 'Beyond world champion.', p: 'Win the world tournament and the Legend League opens. Each title takes you up one rank, ten in all. A loss never takes a rank away.',
        win: 'Win and climb a rank', again: 'Start again from rank 1', start: 'Rewards wait on the steps.', up: 'Rank {n} won!', gift: 'Rank {n} won! {name}', top: 'All ten ranks won! {name}',
        gifts: ['Orange kit', 'Winged ball crest', 'Pink kit', 'Lion crest', 'Champion crest'], aria: 'The ten ranks of the Legend League and their rewards',
      },
      note: { h: 'Tips collect in a notebook.', p: 'Soccer tips based on publicly available coaching material. Read them, or don’t.', alt: 'The soccer notebook in the app, with a list of tips' },
      pack: { h: 'Welcome new friends.', p: 'Three one-time add-on packs. Raise them and put them on your team. You can finish the game without them.', names: ['Ayumu', 'Mio', 'Kenta', 'Riku', 'Kou', 'Hana', 'Hiro', 'An'] },
    },
    none: { h: 'Not in Sakamon:', words: ['Ads', 'Sign-ups', 'Subscriptions', 'Punishment for losing', 'Punishment for leaving'], end: 'Just you and your player.', p: 'Plays offline and collects no data. Take a few days off; your player will be waiting.' },
    end: { h: 'Continue on iPhone.', p: 'Free, with one-time add-on packs.', qr: 'Scan with your iPhone camera', bye: 'See you!' },
    foot: { privacy: 'Privacy policy and contact (Japanese)', note: 'This site uses no cookies and no analytics.', fonts: 'Fonts: DotGothic16, M PLUS Rounded 1c (SIL OFL)' },
    friend: {
      title: 'A challenge from a {type}, {pk}/5 penalties | Sakamon', description: 'Scroll, and a soccer player grows up. Who will you become?',
      h: 'You have been challenged.', p: 'Same five kicks. Let’s play.', duel: 'Go to penalties', grow: 'Raise my own player',
    },
  },
};

export const fill = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
