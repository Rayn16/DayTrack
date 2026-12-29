// What the app knows by heart: the stats, what a habit trains, the 18 skill paths, the daily bosses and the cities.

export const STATS=[
  ['arms','Arms'],['chest','Chest'],['back','Back'],['core','Core'],['legs','Legs'],['endurance','Endurance'],
  ['discipline','Discipline'],['vitality','Vitality'],['creativity','Creativity'],['focus','Focus'],
  ['charisma','Charisma'],['faith','Faith'],['wealth','Wealth'],['intellect','Intellect'],
];
export const BODY_STATS=6; // the first six sit on the body

// What a habit trains, from the words in its name. Several rules can match.
export const RULES=[
  [/push.?ups?|press.?ups?|ضغط|bench/i,{chest:1,arms:1,core:.3}],
  [/\bdips?\b/i,{chest:1,arms:1}],
  [/pull.?ups?|chin.?ups?|\brows?\b|deadlift|muscle.?up|عقلة/i,{back:1,arms:1}],
  [/curls?|biceps?|triceps?|\barms?\b|shoulder|handstand/i,{arms:1,core:.3}],
  [/plank|sit.?ups?|crunch|\babs\b|\bcore\b|leg raise|l.?sit|hollow/i,{core:1}],
  [/squats?|lunges?|\blegs?\b|calf|calves|pistol|jump/i,{legs:1,core:.2}],
  [/\brun|jog|walk|steps\b|cardio|bike|cycl|swim|hike|skipping|jump rope|burpee|مشي|جري/i,{endurance:1,legs:.5}],
  [/gym|workout|work out|exercise|train|calisthenic|sport|football|soccer|basketball|padel|fitness|رياضة|تمرين/i,{arms:.5,chest:.5,back:.5,core:.5,legs:.5,endurance:.5}],
  [/stre?[tc]+h|strecth|yoga|mobility/i,{vitality:.6,core:.3}],
  [/study|homework|course|class|lesson|exam|revis|research|learn|lecture|مذاكرة|دراسة/i,{intellect:1,focus:.5}],
  [/^(?!.*qur'?an|.*قرآن).*(\bread|book|pages?\b|chapter|قراءة)/i,{intellect:1,focus:.3}],
  [/\bcode|coding|program|python|javascript|unity|github/i,{intellect:1,creativity:.3,wealth:.3}],
  [/english|arabic|japanese|spanish|french|korean|language|duolingo|vocab/i,{intellect:1,charisma:.5}],
  [/focus|deep work|pomodoro|no phone|meditat|journal/i,{focus:1}],
  [/draw|paint|sketch|music|guitar|piano|sing|\bwrit|design|\bart\b|edit|video|photo|blender|vroid/i,{creativity:1}],
  [/pray|salah|salat|prayer|quran|qur'?an|dhikr|adhkar|azkar|mosque|masjid|fajr|dhuhr|asr|maghrib|isha|dua|fasting|\bfast\b|صلاة|قرآن|اذكار|أذكار/i,{faith:1,discipline:.3}],
  [/clean|tidy|laundry|dishes|make (the |my )?bed|chores|organi[sz]e|wake up|alarm|routine|vacuum|trash/i,{discipline:1}],
  [/water|drink|vitamin|meds|medicine|pill|sleep|\bnap\b|diet|\beat|meal|fruit|veg|protein|cook|healthy|skincare|shower|teeth|floss|sun ?light/i,{vitality:1}],
  [/\bcall|friend|family|\bmom|\bdad|mother|father|brother|sister|text |meet|social|visit|guests?|gift|people/i,{charisma:1}],
  [/\bwork\b|\bjob\b|money|sav(e|ing)|budget|invest|\bbills?\b|\bpay\b|business|client|email|meeting|apply|interview|resume|cv\b|sell|haraj/i,{wealth:1}],
];

// The parts of the body, from the top down. spot: where the line of a label on the right ends (x, y, z of figure.bin, mirrored for the left),
// side: where its label goes first, turn: how far the body turns to show it, tall: how much of the body fits when a page is about this part.
export const ZONES = {
  head: { spot: [18, 120, 66], side: 'l', turn: .3, tall: 460, mid: 40 },
  neck: { spot: [16, 226, 39], side: 'r', turn: 0, tall: 460 },
  chest: { spot: [64, 326, 59], side: 'r', turn: .25, tall: 560 },
  back: { spot: [96, 420, -41], side: 'l', turn: Math.PI - .35, tall: 620 },
  arms: { spot: [186, 455, 17], side: 'l', turn: .35, tall: 640, mid: 40 },
  core: { spot: [30, 560, 52], side: 'r', turn: .2, tall: 560 },
  hands: { spot: [262, 716, 17], side: 'l', turn: .45, tall: 640 },
  thighs: { spot: [84, 850, 37], side: 'r', turn: .35, tall: 640 },
  calves: { spot: [84, 1075, 39], side: 'l', turn: .4, tall: 600 },
  feet: { spot: [92, 1258, 29], side: 'l', turn: .3, tall: 520, mid: -120 },
};
// Where a habit lives when its name says so. The rest go by the stat they train most.
export const SPOTS = [
  [/water|drink|vitamin|meds|medicine|pill|protein|\beat|meal|diet|fruit|veg|ماء|مويه|شرب|دواء|sing\b|speech|speaking/i, 'neck'],
  [/stre?[tc]+h|strecth|yoga|mobility|تمدد|إطالة/i, 'hands'],
  [/walk|steps\b|مشي|خطو/i, 'feet'],
  [/sleep|\bnap\b|wake|نوم/i, 'head'],
  [/clean|tidy|laundry|dishes|\bbed\b|chores|vacuum|trash|teeth|shower|skincare/i, 'hands'],
];
export const STAT_ZONE = { arms: 'arms', chest: 'chest', back: 'back', core: 'core', legs: 'thighs', endurance: 'calves', discipline: 'head', vitality: 'neck', creativity: 'hands', focus: 'head', charisma: 'neck', faith: 'head', wealth: 'hands', intellect: 'head' };
// What the body does on a habit's own page and while a boss waits
export const DOES = [
  [/push.?ups?|press.?ups?|bench|ضغط/i, 'pushup'], [/pull.?ups?|chin.?ups?|\brows?\b|muscle.?up|عقلة/i, 'pullup'], [/plank/i, 'plank'], [/sit.?ups?|crunch|\babs\b|\bcore\b|leg raise|بطن/i, 'situp'],
  [/squats?|lunges?|\blegs?\b|pistol|burpee/i, 'squat'], [/\brun|jog|جري|ركض/i, 'run'], [/walk|steps\b|hike|مشي/i, 'walk'], [/stre?[tc]+h|strecth|yoga|mobility|تمدد|إطالة/i, 'stretch'],
];

// Steps from easy to hard: [name, goal, how]
export const PATHS=[
  {id:'pushup',name:'Push-up path',re:/push.?ups?|press.?ups?|bench|ضغط/i,st:{chest:1,arms:1,core:.3},steps:[
    ['Wall push-ups','3 sets of 15','Hands on a wall at shoulder height, body straight. Bring your chest to the wall and push back.'],
    ['Incline push-ups','3 sets of 12 on a table or bench','Hands on a sturdy table edge. The lower the surface, the harder it gets.'],
    ['Knee push-ups','3 sets of 15','Knees on the floor, hips in line with your shoulders, chest close to the floor on every rep.'],
    ['Full push-ups','3 sets of 10','Hands under your shoulders, elbows about 45° from your body, squeeze your glutes so your hips don\'t sag.'],
    ['Diamond push-ups','3 sets of 10','Thumbs and index fingers make a diamond under your chest. Works the triceps much harder.'],
    ['Archer push-ups','3 sets of 6 each side','Hands wide. Shift your weight onto one arm while the other stays straight out to the side.'],
    ['One-arm push-up','3 reps each side','Feet wide, hand under your chest. Start on an incline and lower it over the weeks.']]},
  {id:'pullup',name:'Pull-up path',re:/pull.?ups?|chin.?ups?|\brows?\b|عقلة/i,st:{back:1,arms:1},steps:[
    ['Dead hang','Hold 30 seconds','Hang from a bar with straight arms and active shoulders. Builds the grip everything else needs.'],
    ['Scapular pulls','3 sets of 10','While hanging, pull your shoulders down and back without bending your arms.'],
    ['Australian rows','3 sets of 12','Under a low bar or sturdy table, body straight, pull your chest up to it.'],
    ['Negative pull-ups','3 sets of 5, 5 seconds down','Jump or step to the top, then lower yourself as slowly as you can.'],
    ['First pull-up','1 clean rep','From a full hang to chin over the bar, no kicking or swinging.'],
    ['Pull-ups','3 sets of 8','Same clean form. Rest two minutes between sets.'],
    ['Muscle-up','1 rep','An explosive chest-to-bar pull, then lean over the bar and press up. Practise high pull-ups first.']]},
  {id:'legs',name:'Leg path',re:/squats?|lunges?|\blegs?\b|calf|calves|pistol|أرجل|ساق/i,st:{legs:1,core:.3},steps:[
    ['Bodyweight squats','3 sets of 20','Feet shoulder width, sit back and down until your thighs are level, knees follow your toes.'],
    ['Lunges','3 sets of 12 each leg','A long step forward, back knee almost touches the floor, chest up.'],
    ['Bulgarian split squats','3 sets of 10 each leg','Back foot on a chair, lower straight down on the front leg.'],
    ['Assisted pistol squat','3 sets of 5 each leg','Hold a door frame and squat on one leg with the other straight out in front.'],
    ['Pistol squat','5 each leg','The same with no help. Reach your arms forward for balance.'],
    ['Shrimp squat','5 each leg','Hold your back foot behind you and lower that knee to the floor.']]},
  {id:'core',name:'Core path',re:/plank|sit.?ups?|crunch|\babs\b|\bcore\b|بطن/i,st:{core:1},steps:[
    ['Plank','Hold 60 seconds','Elbows under shoulders, body one straight line, squeeze your glutes.'],
    ['Hollow body hold','Hold 30 seconds','Lower back pressed into the floor, arms and legs a little off the ground.'],
    ['Hanging knee raises','3 sets of 12','Hang from a bar and bring your knees to your chest without swinging.'],
    ['Hanging leg raises','3 sets of 10','Straight legs up to hip height or higher.'],
    ['L-sit','Hold 10 seconds','On parallel bars, two chairs or the floor, press up and hold your legs straight out.'],
    ['Dragon flag','3 sets of 3','Lying on a bench, hold behind your head, lift your whole straight body and lower it slowly.']]},
  {id:'handstand',name:'Handstand path',re:/handstand/i,st:{arms:1,core:.5,focus:.3},after:['pushup',4],steps:[
    ['Pike hold','Hold 30 seconds','Hands on the floor, hips high, weight leaning into your shoulders.'],
    ['Wall walk','3 reps','Feet on the wall, walk your hands in until your chest is close to it, then walk back out.'],
    ['Chest-to-wall handstand','Hold 45 seconds','Belly facing the wall, body straight, push the floor away.'],
    ['Kick-up to the wall','10 soft kick-ups','Back to the wall, kick up gently with one leg and let the other follow.'],
    ['Freestanding handstand','Hold 10 seconds','Balance with your fingertips. Learn to bail out by stepping or cartwheeling to the side first.'],
    ['Handstand push-up (wall)','3 sets of 3','Lower your head to the floor between your hands and press back up.']]},
  {id:'dips',name:'Dip path',re:/\bdips?\b/i,st:{chest:1,arms:1},after:['pushup',4],steps:[
    ['Bench dips','3 sets of 12','Hands on a chair behind you, bend your elbows to 90° and push back up.'],
    ['Support hold','Hold 30 seconds','On parallel bars or two sturdy chairs, arms locked, shoulders down.'],
    ['Negative dips','3 sets of 5, 5 seconds down','Start at the top and lower yourself slowly.'],
    ['Parallel bar dips','3 sets of 10','Lean a little forward and go down until your shoulders are below your elbows.'],
    ['Straight bar dips','3 sets of 5','On a single bar: harder balance, and the first step to a muscle-up.']]},
  {id:'run',name:'Running',re:/\brun|jog|جري|ركض/i,st:{endurance:1,legs:.5},steps:[
    ['Brisk walk','30 minutes','Walk fast enough that talking takes a little effort.'],
    ['Run and walk','1 min run, 1 min walk, 10 times','Run slowly enough to talk. Speed comes later.'],
    ['Run 2 km','Without stopping','Same easy pace. If you have to stop, slow down next time.'],
    ['Run 5 km','Without stopping','Add about 10% distance a week, not more.'],
    ['5 km under 30 minutes','One timed run','One faster day a week, everything else easy.'],
    ['Run 10 km','Without stopping','A long slow run once a week builds it.']]},
  {id:'cook',name:'Cooking',re:/cook|طبخ/i,st:{vitality:1,creativity:.3},steps:[
    ['Perfect eggs','Boiled, scrambled and fried','Boiled: 7 minutes in boiling water then cold water. Scrambled: low heat, keep stirring, take off a little early.'],
    ['Rice that isn\'t sticky','3 good pots','Rinse until the water runs clear, about 1 cup rice to 1.5 water, lid on, lowest heat 15 minutes, rest 10.'],
    ['Juicy chicken','Pan-cooked chicken breast','Even thickness, hot pan, don\'t move it for the first 5 minutes, rest it 5 minutes before cutting.'],
    ['One family dish','Kabsa or any dish from home','Ask someone at home to cook it with you once, then make it alone.'],
    ['Meal prep','3 days of lunches in one go','Pick one protein, one carb and one vegetable, cook them together, split into boxes.'],
    ['10 dishes from memory','No recipe needed','Write the ten down and tick them off as you learn each one.']]},
  {id:'money',name:'Money',re:/budget|sav(e|ing)|ميزانية|ادخار/i,st:{wealth:1,discipline:.3},steps:[
    ['Track every riyal','7 days','Write down everything you spend for a week. Just looking at it changes habits.'],
    ['Monthly budget','A plan for one month','Split income into needs, wants and savings (a common start is 50/30/20).'],
    ['Pay yourself first','Save 10% of every income for a month','Move it out the day the money arrives, before spending anything.'],
    ['Emergency fund','1 month of expenses saved','Keep it separate from your spending account.'],
    ['Learn halal investing','Understand how funds and sukuk work','Read how index funds and sukuk work and what fees mean. Learn before you put money in.'],
    ['Emergency fund','3 months of expenses saved','Now money surprises stop being emergencies.']]},
  {id:'focus',name:'Deep focus',re:/focus|deep work|pomodoro|تركيز/i,st:{focus:1,discipline:.3},steps:[
    ['One pomodoro','25 minutes, phone in another room','One task, a timer, no switching.'],
    ['Four pomodoros','In one day','25 minutes on, 5 minutes off, four times.'],
    ['Deep work block','90 minutes in one go','Plan what you\'ll do before you start, close everything else.'],
    ['Deep work week','A 90-minute block every day for 7 days','Same time every day makes it automatic.'],
    ['Double block','Two 90-minute blocks in one day','A real break between them: walk, eat, no screens.']]},
  {id:'prayer',name:'Prayer on time',re:/pray|salah|salat|صلاة/i,st:{faith:1,discipline:.5},steps:[
    ['One full day','All five prayers on time','Turn on prayer alerts in Settings so your phone tells you.'],
    ['Seven days','All five on time for a week','If you miss one, just restart the count.'],
    ['Fajr streak','Fajr on time for 14 days','Sleep earlier the night before; it\'s the hardest one.'],
    ['Thirty days','All five on time for a month','By now it\'s a habit, not an effort.']]},
  {id:'quran',name:'Quran memorization',re:/qur.?an|قرآن/i,st:{faith:1,focus:.3},after:['prayer',1],steps:[
    ['The last ten surahs','From Al-Fil to An-Nas','A few verses a day: read, repeat ten times, recite them in your prayers.'],
    ['Half of Juz Amma','Up to Al-A\'la','Review old surahs every day before adding new ones.'],
    ['Juz Amma','All of juz 30','Recite to someone who can correct you.'],
    ['Juz Tabarak','All of juz 29','Same method: little by little, with daily review.'],
    ['Surah Al-Kahf','By heart','Many read it every Friday; that\'s weekly review built in.']]},
  {id:'speak',name:'Public speaking',re:/public speaking|speech/i,st:{charisma:1,creativity:.3},steps:[
    ['Watch yourself','Record a 1-minute talk and watch it','Any topic. Watching it back is uncomfortable, and that\'s how you improve.'],
    ['Tell a story','To friends, without notes','Beginning, problem, ending. Keep it under two minutes.'],
    ['No filler words','A 3-minute talk with no "umm"','Pause instead of saying "umm". Pauses sound confident.'],
    ['Speak up','Share an idea in a group or class','Say it in the first ten minutes before nerves build.'],
    ['Presentation','A 5-minute talk in front of people','Practise it out loud three times the day before.']]},
  {id:'firstaid',name:'First aid',re:/first aid/i,st:{vitality:.5,intellect:.5,charisma:.3},steps:[
    ['Call for help','Know 997 and the recovery position','In Saudi Arabia 997 is the ambulance. Practise rolling someone onto their side with a friend.'],
    ['Bleeding','Know how to stop it','Firm pressure with a clean cloth and keep pressing. Raise the limb if you can.'],
    ['Burns','Know what to do','Cool running water for 20 minutes. No ice, no toothpaste.'],
    ['Choking','Know the steps','Five firm back blows between the shoulder blades, then five abdominal thrusts.'],
    ['CPR','Take a certified course','30 hard, fast chest pushes (100-120 a minute) and 2 breaths. A real course is the only proper way to learn it.']]},
  {id:'sleep',name:'Sleep routine',re:/\bsleep|نوم/i,st:{vitality:1,discipline:.5},steps:[
    ['Same wake-up time','7 days in a row','Even on weekends.'],
    ['Screens off','No screens 30 minutes before bed for 7 days','Read, pray or stretch instead.'],
    ['Seven hours','7+ hours sleep for 7 nights','Make "Sleep 7 hours" a habit and tick it each morning.'],
    ['Before midnight','Asleep before 12 for 14 nights','Move bedtime earlier 15 minutes at a time.']]},
  {id:'typing',name:'Touch typing',re:/typing/i,st:{intellect:.5,focus:.5,wealth:.3},steps:[
    ['Home row','Type without looking at the keys','Fingers on ASDF and JKL;. Cover your hands if you have to.'],
    ['30 words a minute','Without looking','Try monkeytype.com, 10 minutes a day.'],
    ['50 words a minute','With 95% accuracy','Accuracy first, speed follows.'],
    ['70 words a minute','With 95% accuracy','Practise real sentences, not just words.'],
    ['90 words a minute','With 95% accuracy','You now type faster than most people think.']]},
  {id:'code',name:'Coding',re:/\bcod(e|ing)|program|python|برمجة/i,st:{intellect:1,creativity:.3,wealth:.5},after:['focus',1],steps:[
    ['Python basics','Variables, loops and functions','Any free beginner course. Type every example yourself.'],
    ['A small program','A calculator or quiz game','Finishing something small teaches more than another tutorial.'],
    ['Git and GitHub','Push a project to GitHub','Learn commit, push and pull.'],
    ['A real tool','Build something you\'ll actually use','Automate something boring in your own life.'],
    ['Share it','Someone else uses your code','Help a friend, or fix a small issue in an open project.']]},
  {id:'lang',name:'A new language',re:/language|duolingo|vocab|لغة/i,st:{intellect:1,charisma:.5},steps:[
    ['First 100 words','The most common 100 words','Flashcards, 10 minutes a day.'],
    ['30-day streak','A lesson every day for a month','Small and daily beats long and rare.'],
    ['First conversation','5 minutes with a real person','Online exchange partners or a friend who speaks it.'],
    ['A show without subtitles','One episode','Pick something you\'ve already seen in your own language.']]},
];

// One boss a day at a random time: [name, challenge, stat, elite challenge].
// The order matters: every device picks the same boss for a day by its place in this list.
export const BOSSES=[
  ['Sloth Golem','25 push-ups','chest','60 push-ups, any sets'],
  ['Plank Wraith','Hold a plank for 90 seconds','core','Hold a plank for 3 minutes, breaks allowed'],
  ['Squat Goblin','40 squats','legs','100 squats'],
  ['Clutter Hydra','Tidy up for 10 minutes','discipline','Clean your whole room, floor included'],
  ['Thirst Djinn','Drink 2 glasses of water','vitality','Drink 3 glasses of water and eat some fruit'],
  ['Scroll Specter','Read 10 pages of a book','intellect','Read 20 pages of a book'],
  ['Phantom of Silence','Call or text family or a friend','charisma','Call someone you haven\'t talked to in a while'],
  ['Doomscroll Dragon','Phone face down for 15 minutes','focus','Phone in another room for 18 minutes'],
  ['Dust Titan','20 burpees','endurance','50 burpees'],
  ['Wallet Leech','Skip one thing you wanted to buy today','wealth','Write down every riyal you spent this week'],
  ['Shade of Heedlessness','Read a page of Quran or say your adhkar','faith','Read 2 pages of Quran and say your adhkar'],
  ['Blank Page Imp','Draw, write or make something for 10 minutes','creativity','Draw, write or make something for 18 minutes'],
  ['Stiff Ogre','Stretch for 5 minutes','vitality','Stretch your whole body for 12 minutes'],
  ['Pull-up Harpy','3 sets of pull-ups or rows','back','5 sets of pull-ups or rows'],
];

export const CITIES=[
  ['Jeddah',21.5433,39.1728],['Makkah',21.4225,39.8262],['Madinah',24.4686,39.6142],['Riyadh',24.7136,46.6753],
  ['Dammam',26.4207,50.0888],['Al Ahsa',25.3833,49.5856],['Taif',21.2703,40.4158],['Abha',18.2164,42.5053],
  ['Tabuk',28.3838,36.555],['Buraidah',26.326,43.975],['Hail',27.5114,41.7208],['Jazan',16.8892,42.5511],
  ['Yanbu',24.0895,38.0618],['Najran',17.4933,44.1277],
];

// What the phone app says by itself (Phone.word in android/). It gets these in the app's language.
export const PHONE = ['Reminders', 'Prayer times', 'Done', '10 min', 'Tomorrow', 'Boss fights', 'Boss fights, quiet', 'Walks', 'Walk', 'Recording your route', 'Unlock DayTrack',
  'Hey Gwen, listening', 'Hey Gwen, she answers', 'Say “Hey Gwen” any time', 'Turn off', 'Getting ready, a one-time 40 MB download…', 'Couldn\'t get ready, trying again soon', 'Gwen\'s here', 'Tap to talk'];
