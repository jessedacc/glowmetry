// Coach tab: a chat coach that runs on the phone. It matches questions to a hand-written knowledge base,
// uses his own data where it helps, and routes anything serious to real people and help lines.
import { P, S, today, streak, dayStats, areasNow, hooks } from './plan.js';
import { $, esc, ls, K } from './store.js';
import { ACT, ICON } from './ui.js';
import { levelInfo, AREAS, AREA_IDS } from './data.js';

let H = null, ctx = { topic: null, shown: 0 }, typing = false;
const MAX = 160;
const hist = () => (H ||= ls.get(K.chat, []) || []);
const persist = () => { if (H.length > MAX) H.splice(0, H.length - MAX); ls.set(K.chat, H); };
const pick = a => a[(Math.random() * a.length) | 0];
// tiny markup: **bold**, newlines kept by the bubble's CSS
const fmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const tel = (n, label = n) => `<a href="tel:${n.replace(/[^\d+]/g, '')}">${label}</a>`;

const CHIPS = ['How am I doing?', 'Confidence', 'Clear skin', 'Best haircut', 'Talking to my crush', 'Make friends', 'Get taller?', 'Get stronger', 'Style tips', 'Does mewing work?', 'Can’t focus', 'Sleep', 'Feeling stressed'];

// ---------- safety first ----------
const CRISIS = /\b(kill(ing)? ?my ?self|suicid\w*|end (it all|my life)|want(ed)? to die|wanna die|don'?t want to (live|be alive|exist|be here)|self[- ]?harm\w*|cut(ting)? my ?self|hurt(ing)? my ?self|kms|no reason to live|better off dead|take my (own )?life)\b/;
const ABUSE = /\b(abus(e|ed|es|ing)|(someone|he|she|they|my (dad|mom|mum|step\w*|uncle|brother|coach)) (hits|hurts|beats|touches|touched|hit|hurt) me|touched me|beats me|unsafe at home|scared to go home|scared of my (dad|mom|mum|step\w*))\b/;
const EATING = /\b(starv(e|ing) my ?self|not eating|stop(ped)? eating|throw(ing)? up after|make my ?self (throw up|sick|puke)|purg(e|ing)|bing(e|ing)|skip(ping)? meals to|anorexi\w*|bulimi\w*|eating disorder)\b/;
const SAFE = {
  crisis: () => `I’m really glad you told me. You matter, and you don’t have to carry this alone.

<b>Please talk to someone right now:</b> a parent, another adult you trust, or a school counselor.

<b>Free, private, any time:</b>
• US: call or text ${tel('988')}
• UK: Childline ${tel('08001111', '0800 1111')}, or Samaritans ${tel('116123', '116 123')}
• Canada: Kids Help Phone ${tel('18006686868', '1-800-668-6868')}, or text CONNECT to <a href="sms:686868">686868</a>
• Australia: Kids Helpline ${tel('1800551800', '1800 55 1800')}
• Anywhere else: findahelpline.com

<b>If you might act on it, call your emergency number now</b> (911, 999, 112 or 000).

I’m only an app, so I can’t check on you. A real person can, and they want to.`,
  abuse: () => `I’m sorry this is happening. It’s not your fault, and you deserve to be safe.

<b>Tell an adult you trust as soon as you can:</b> a teacher, a school counselor, a relative, or a friend’s parent.

• US: Childhelp ${tel('18004224453', '1-800-422-4453')} (call or text, any time)
• UK: Childline ${tel('08001111', '0800 1111')}
• Canada: Kids Help Phone ${tel('18006686868', '1-800-668-6868')}
• Australia: Kids Helpline ${tel('1800551800', '1800 55 1800')}

<b>In danger right now? Call your emergency number</b> (911, 999, 112 or 000).`,
  eating: () => `Thanks for telling me. Not eating enough, or making yourself sick, can really hurt your body while you’re growing, and lots of people struggle with it in secret.

<b>Please tell a parent or your doctor.</b> It gets easier with help, and the sooner the better.

• US: ANAD helpline ${tel('18883757767', '1-888-375-7767')}
• UK: Beat Youthline ${tel('08088010711', '0808 801 0711')}
• Or talk to your school counselor.

If you ever feel like hurting yourself, call or text ${tel('988')} (US) or Childline ${tel('08001111', '0800 1111')} (UK).`,
};

// ---------- knowledge base ----------
// m: patterns (+1 each), s: strong patterns (+3 each). intro/tips use **bold**. data(): optional line from his own data.
const T = [
  { id: 'hello', s: [/^(hi+|hey+|hello|yo+|sup|wass?up|what'?s up|hiya|good (morning|afternoon|evening))\b/], intro: () => `Hey${P?.name ? ' ' + P.name : ''}! Ask me anything about looks, style, skin, hair, training, confidence, talking to people, focus or sleep. Or tap a topic below.`, tips: [] },
  { id: 'thanks', s: [/^(thanks|thank you|thx|ty|cheers|appreciate it|ok thanks)\b/], intro: () => pick(['Anytime. Keep going.', 'Happy to help. You’ve got this.', 'Any time. Now go tick something off.']), tips: [] },
  { id: 'bye', s: [/^(bye|goodbye|see you|cya|later|gn|good ?night)\b/], intro: () => pick(['Later! Your plan’s waiting when you’re back.', 'See you. Get some good sleep.']), tips: [] },
  { id: 'help', s: [/what can (you|u) do|how do(es)? (this|you|it) work|what are (you|u)\b|who are (you|u)|are (you|u) (an? )?(ai|bot|real|human|person)/], intro: () => `I’m your coach, built into this app. I run on your phone, so nothing you type leaves it. I’m not a person and not an online AI: I know a set of topics really well and I can see your progress in the app.

Ask me about **looks and style, skin, hair, height, training, food, sleep, confidence, friends and crushes, focus, stress**, or **“how am I doing?”**

For anything serious, talk to a parent or another adult you trust.`, tips: [] },
  { id: 'progress', s: [/how am i doing|my progress|my stats|my level|my rank|my streak|how far|am i improving|progress report/], m: [/\bprogress\b/, /\bstats?\b/, /\bxp\b/], intro: () => progress(), tips: [], acts: [['My plan', 'tab:plan']] },
  { id: 'app', s: [/how do (xp|levels?|ranks?|streaks?|check-?ins?) work|what (is|are) (xp|ranks?|levels?|streaks?)|how do i (level|rank) up/], m: [/\b(xp|rank|level up|streak|check-?in|achievement)s?\b/], intro: () => `**XP:** every task you tick earns XP. Tools (outfit check, workouts, focus) give XP too.
**Streak:** finish at least 70% of a day’s plan to keep it going. Longer streaks give a bonus each day.
**Levels and ranks:** every 5 levels is a new rank: Rookie → Contender → Challenger → Elite → Prime → Apex → Legend.
**Weekly check-in:** rate each area again; your plan adapts to it.
**Your plan adapts:** finish most of it and it gets harder; miss a lot and it gets lighter.`, tips: [] },
  { id: 'privacy', s: [/delete (my|all)|privacy|who can see|is (this|it) private|my data|reset (the )?app/], intro: () => 'Everything stays on this phone: your answers, photos, recordings and this chat. Nothing is uploaded. To wipe it all, tap the gear at the top right, then **Delete everything**.', tips: [] },

  { id: 'glowup', s: [/look (better|good|great|more attractive|hotter|older|mature)|more attractive|attractive|glow[- ]?up|handsome|better[- ]looking|good[- ]looking|improve my (look|looks|face|appearance)|level up my looks/], intro: () => 'The biggest glow-ups at your age, roughly in order of how much they change:', data: () => { const a = areasNow() || {}, o = AREA_IDS.filter(k => a[k] != null).sort((x, y) => a[x] - a[y]); return o.length ? `Your plan covers all of these. Most room to grow right now: **${AREAS[o[0]].name}**.` : ''; }, tips: [
    '**A haircut that suits your face,** refreshed every 4–6 weeks.',
    '**Clear skin:** gentle cleanser, moisturizer and sunscreen every day, benzoyl peroxide for spots.',
    '**Posture:** head back over your shoulders, chest up. You instantly look taller and more confident.',
    '**Clothes that fit,** in colors that suit your skin and hair.',
    '**Fitness:** 3 workouts a week builds your shoulders and back, and gives you energy.',
    '**Sleep 8–10 hours:** better skin, less puffiness, and it’s when you grow.',
    '**Hygiene:** daily shower, deodorant, clean teeth, fresh clothes.',
    '**Confidence and a real smile.** It’s the thing people notice first.'], acts: [['Outfit check', 'tool:outfit'], ['Posture scan', 'tool:posture'], ['Face scan (Glowmetry)', 'tool:glow']] },
  { id: 'rateme', s: [/rate (me|my (face|looks))|am i (ugly|hot|cute|attractive|good[- ]looking|handsome)|how (good )?(do i|i) look|i'?m (so )?ugly|i look (ugly|bad|weird)|out of (10|ten)/], m: [/\bugly\b/], intro: () => 'I don’t rate faces, and I’d say the same if you were a model. Here’s why, and what I can do instead:', tips: [
    '**Scores make people feel worse, not look better.** And your face will change a lot between now and 20.',
    '**I measure the things you control:** the outfit check rates colors and fit, the posture scan measures your head position, and Glowmetry measures face shape and proportions without a score.',
    '**Most of what makes someone attractive is in your control:** grooming, haircut, style, fitness, posture, confidence and being fun to be around.',
    '**If you feel ugly a lot of the time,** please talk to someone you trust. Loads of people your age feel this, and it does get better.'], acts: [['Outfit check', 'tool:outfit'], ['Posture scan', 'tool:posture']] },
  { id: 'looksmax', s: [/looks ?max\w*|mogg?(ing|ed)?\b|\bpsl\b|\bmog\b|chad|incel|black ?pill|sub ?5|hunter eyes|canthal tilt|maxx?ing/], intro: () => 'Looksmaxxing forums and “mogging” videos rate faces with numbers. They’re built to make people feel bad so they keep watching. What’s actually true:', tips: [
    '**Faces aren’t a number.** How attractive someone seems depends on expression, confidence, style, voice, humor and how they treat people, not millimeters.',
    '**You’re still growing.** Your face changes a lot until about 18–20. Judging it now is like rating a movie after five minutes.',
    '**Many “hacks” are harmful:** bone smashing, crash diets, steroids, “test boosters”, DIY peels. Some cause permanent damage.',
    '**Focus on what you control:** skin, hair, fit, posture, fitness, sleep and social skills. That’s what this app is built around.',
    '**If you check the mirror a lot, avoid photos, or feel bad about your face most days,** talk to a parent or counselor. That feeling is common and it can get better.'], acts: [['My plan', 'tab:plan']] },
  { id: 'jaw', s: [/mew(ing)?|jaw ?line|jaw|bone ?smash\w*|chiseled|sharper face|face shape|cheek ?bones?/], m: [/\bchin\b/], intro: () => 'Honest answer: your bone structure comes from your genes and puberty, and it keeps developing until your late teens. Most guys’ faces get more defined as they grow.', tips: [
    '**What actually helps now:** good posture (head back over your shoulders), a healthy body-fat level from sport and normal eating, and enough sleep.',
    '**Mewing (tongue posture):** resting your tongue on the roof of your mouth with lips closed is a healthy habit and helps you breathe through your nose. Claims that it reshapes your jaw aren’t proven. Keep it gentle, never forced.',
    '**Neck and posture training** makes your jaw and neck line look sharper, especially from the side. It’s in your Glowmetry face routine.',
    '**Skip jaw trainers and hard “jaw exercise” gadgets.** They can hurt the joint in front of your ear.',
    '**Never bone smash.** Hitting your face doesn’t grow bone the way people online claim. It can crack bone, damage nerves and teeth, and leave scars.',
    '**Crooked teeth or bite problems?** An orthodontist can help, and early teens is the most common time for braces.'], acts: [['Posture scan', 'tool:posture'], ['Face routine (Glowmetry)', 'tool:glow']] },
  { id: 'confidence', s: [/confiden\w*|insecure|self[- ]?esteem|shy\b|awkward|believe in myself|feel (like a )?loser|not good enough/], m: [/nervous around/, /\bscared\b/], intro: () => 'Confidence isn’t a feeling you wait for. You build it by doing slightly scary things and seeing that you’re fine.', tips: [
    '**Keep small promises to yourself.** Every task you tick tells your brain “I do what I say.” That’s where real confidence comes from.',
    '**Body first.** Stand tall, shoulders back, chin level, walk a little slower. People read confidence from posture before you say a word.',
    '**Do one scary thing a day.** That’s what your daily challenge is for: say hi, ask a question in class, order your own food.',
    '**Stop the comparison scroll.** Social media shows everyone’s best 1%. Compare yourself with you last month, not with a highlight reel.',
    '**Talk to yourself like a friend would.** If you wouldn’t say it to a friend, don’t say it to yourself.',
    '**Get good at something.** Sport, music, drawing, coding, a game. Skill gives you confidence that doesn’t depend on looks.',
    '**Nail the basics.** Sleep, showers, clean clothes that fit, a fresh haircut. You carry yourself differently when you know you look put together.',
    '**Everyone’s nervous.** Most people are too busy worrying about themselves to judge you.'], acts: [['Today’s challenge', 'tab:plan'], ['Voice practice', 'tool:voice']] },
  { id: 'talk', s: [/what (do|should) i say|conversation starter|start a conversation|keep (a|the) conversation|awkward silence|run out of things to say|small talk|talk to (people|someone|strangers)/], intro: () => 'Easy ways to start a conversation and keep it going:', tips: [
    '**Comment on what’s around you.** “This line is taking forever.” “That test was brutal.”',
    '**Ask about them.** “What are you into?” “Watching anything good?” “What are you playing right now?”',
    '**Ask for help or an opinion.** “Did you get question 4?” “Which of these is better?”',
    '**The follow-up rule.** Pick one detail from their answer and ask about it. That’s how chats keep going.',
    '**Share a bit about you,** then pass it back: “What about you?”',
    '**Silences are fine.** A pause isn’t a fail. Smile, then ask something new or go back to something from earlier.',
    '**End on a high.** “Good talking to you, see you in class.” It makes the next chat easier.'], acts: [['Voice practice', 'tool:voice']] },
  { id: 'friends', s: [/make (new )?friends|no friends|friend ?group|fit in|be (more )?popular|social skills|people like me|lonely at school/], m: [/\bfriends?\b/, /\bsocial\b/, /\bpopular\b/], intro: () => 'Being good with people is a skill, like a sport. Here’s how to practice it:', tips: [
    '**Be curious.** Ask questions and follow up. People like people who are interested in them.',
    '**Use names.** “Hey Sam.” It makes people feel noticed.',
    '**Find the shared thing:** same class, game, team or teacher.',
    '**Join something.** A team, club, band or group project. Seeing the same people every week is how friendships form.',
    '**Be the one who invites.** “We’re playing ball after school, want to come?” Most people are waiting for someone else to ask.',
    '**Eye contact and a smile.** Look at people when they talk. Looking away now and then is normal; just come back.',
    '**Listen at least as much as you talk.** Don’t plan your next line while they’re talking.',
    '**One bad chat isn’t a verdict on you.** People are busy, shy or in a mood. Try again with someone else.'], acts: [['Voice practice', 'tool:voice']] },
  { id: 'crush', s: [/crush|girlfriend|\bgf\b|boyfriend|\bbf\b|ask (her|him|them|someone) out|dating|go on a date|like (a|this) girl|like (a|this) boy|girls? (like|notice|ignore)|rizz|flirt\w*|she likes|he likes/], m: [/\bgirls?\b/, /\bboys?\b/, /\bdate\b/], intro: () => 'Totally normal to like someone. Here’s what actually helps at your age:', tips: [
    '**Be friends first.** Talk to them like you would anyone: about class, games, shows, plans. No big moves needed.',
    '**Be yourself, just a bit braver.** Say hi, use their name, ask a follow-up question. That’s it.',
    '**Being kind, funny and easy to talk to** matters way more than a jawline.',
    '**Don’t overthink texts.** Reply normally, don’t send five in a row, and don’t analyze every emoji.',
    '**Group hangouts are easier.** Invite them along when your friends are doing something.',
    '**Respect a no.** If they’re not interested, be cool about it. That’s what mature looks like, and people notice.',
    '**Keep your own life going:** sport, friends, hobbies. Someone with their own thing going on is more interesting.',
    '**Never send or ask for private photos.** Under 18 it’s illegal, even between friends, and it can follow you for years.'] },
  { id: 'explicit', s: [/\bsex\w*|porn\w*|penis|masturbat\w*|nudes?\b|condoms?|erection|boner|wet dream|private parts/], intro: () => 'That’s a normal thing to wonder about, but it’s not something I cover. A parent, your doctor or the school nurse can answer properly, and **KidsHealth.org** (the teens section) has private, trustworthy info.\n\nOne rule worth knowing: under 18, sending or asking for nude photos is illegal, even between friends. If someone pressures you or shares photos of you, tell an adult you trust.', tips: [] },
  { id: 'style', s: [/what (should i|to) wear|outfits?|clothes|clothing|dress (better|well)|fashion|\bdrip\b|\bstyle\b|look (better|good) in|colou?rs? (suit|look)|sneakers|shoes|jeans|hoodie/], intro: () => 'Looking good in clothes is mostly about fit and keeping it simple.', data: () => { const o = S.hist.outfit[S.hist.outfit.length - 1]; return o ? `Your last outfit check: **${(Math.round(o.score * 10) / 10).toFixed(1)}/10**.${o.fixes?.[0] ? ` Top fix: ${o.fixes[0]}` : ''}` : ''; }, tips: [
    '**Fit first.** Shoulder seams on your shoulders, sleeves ending at your wrist, pants that don’t bunch at the bottom. A cheap shirt that fits beats an expensive one that doesn’t.',
    '**Build on basics.** Plain T-shirts (white, black, navy, gray), a hoodie, dark jeans or chinos and clean white sneakers go with everything.',
    '**Two or three colors per outfit.** Neutrals plus one color is the easy formula.',
    '**Clean shoes.** People notice. Wipe them down, and swap out gross laces.',
    '**Wear colors that suit you.** The outfit check finds colors that work with your skin and hair.',
    '**No wrinkles or stains.** Hang things up. Creases make good clothes look bad.',
    '**One standout piece is enough:** a watch, a cap or a cool jacket. Not all at once.',
    '**Dress a little better than the occasion,** not a lot. Overdressed looks like trying too hard.'], acts: [['Outfit check', 'tool:outfit']] },
  { id: 'hair', s: [/hair ?(cut|style)|haircut|barber|fade\b|taper|buzz ?cut|my hair|hair (product|gel|wax|paste)|curly hair|hairline/], m: [/\bhair\b/], intro: () => 'A good haircut is the fastest glow-up there is.', tips: [
    '**Find a good barber.** Bring two or three photos of cuts you like and ask what suits your face shape and hair type.',
    '**Get it cut every 4–6 weeks.** A fresh cut looks sharper than any product.',
    '**Match the cut to your face.** Round face: height on top, shorter sides. Long face: less height, a bit of fullness at the sides. Square or oval: most cuts work. Your face shape is in your Glowmetry scan.',
    '**A little product:** a pea-sized bit of matte paste or clay, worked through dry hair. Matte looks more natural than shiny gel.',
    '**Wash it right.** Shampoo 2–4 times a week (more if it gets oily, less if it’s curly or dry), conditioner on the ends.',
    '**Curly or coily hair?** Wash less, use a leave-in conditioner, don’t brush it dry, and ask your barber about a clean shape-up.',
    '**Work with your hair type,** not against it. The best styles follow how your hair naturally falls.'], acts: [['Face scan (Glowmetry)', 'tool:glow']] },
  { id: 'skin', s: [/acne|pimples?|zits?|spots\b|breakouts?|blackheads?|whiteheads?|oily (skin|face)|dry skin|skin ?care|clear skin|my skin|face wash|moisturi[sz]er|sunscreen|spf/], m: [/\bskin\b/], intro: () => 'Breakouts at your age are really common: hormones make your skin oilier. A simple routine helps a lot.', data: () => ({ oily: 'You said your skin is oily: use a foaming cleanser and a light gel moisturizer.', dry: 'You said your skin is dry: use a gentle cream cleanser and a richer moisturizer.', combo: 'You said your skin is combination: light moisturizer everywhere, a bit more on the dry cheeks.', acne: 'You said you break out a lot: tips 4 and 8 below matter most for you.' }[P?.skinType] || ''), tips: [
    '**Morning and night: a gentle cleanser.** Lukewarm water, 30 seconds, pat dry. No hard scrubbing.',
    '**Moisturizer, even if your skin is oily.** A light, oil-free one labeled “non-comedogenic”.',
    '**Sunscreen every morning,** SPF 30 or higher. It also stops pimple marks from staying dark for months.',
    '**For pimples: benzoyl peroxide 2.5–5%,** as a face wash or a thin layer on spots. It can bleach towels and pillowcases, so use white ones. Check with a parent before starting.',
    '**Give it 8–12 weeks.** Skin takes time. Don’t switch products every week.',
    '**Don’t pick or pop.** It causes scars and dark marks that last much longer than the pimple.',
    '**Change your pillowcase twice a week,** wipe your phone screen, and keep hair products off your forehead.',
    '**Painful spots, scarring, or nothing working after 3 months? See a doctor.** Prescription treatments work really well. Tell a parent: it’s a normal reason to see a doctor.'] },
  { id: 'height', s: [/taller|height|grow (more|tall)|i'?m short|too short|being short|how tall|growth spurt|stop growing/], intro: () => 'Most of your height comes from your genes, and boys usually keep growing until 16–18, sometimes longer. Growth spurts often hit between about 12 and 16.', tips: [
    '**Sleep 8–10 hours.** Growth hormone is mostly released in deep sleep.',
    '**Eat enough:** three meals with protein, plus milk, yogurt or other calcium foods. Never diet while you’re growing.',
    '**Stay active.** Sport and jumping are great for your bones.',
    '**Posture makes you look taller right now.** A head-forward slouch can cost you a couple of centimeters.',
    '**Skip pills, “height boosters” and stretching gadgets.** None of them work, and some are unsafe.',
    '**Worried about your growth?** A doctor can check your growth chart. It’s a quick, normal check.'], acts: [['Posture scan', 'tool:posture']] },
  { id: 'puberty', s: [/puberty|voice (crack|break|deep)\w*|deeper voice|body hair|armpit hair|late bloomer|hormones?/], intro: () => 'Everyone goes through puberty on their own schedule. For boys it usually starts somewhere between about 9 and 14, and it lasts a few years.', tips: [
    '**Voice cracks, growth spurts, more sweat and oil, body hair, acne:** all normal.',
    '**Starting later doesn’t mean ending up shorter or weaker.** Late starters often catch up and keep growing for longer.',
    '**Shower every day and use deodorant.** Sweat starts to smell more during puberty.',
    '**Moods can swing.** Sleep, food, exercise and talking to people help a lot.',
    '**Questions or worries?** A parent, your doctor or the school nurse has heard it all before. KidsHealth.org has good, private info for teens.'] },
  { id: 'supps', s: [/steroids?|sarms?|test(osterone)? boost\w*|testosterone|creatine|protein (powder|shake)|whey|pre-?workout|supplements?|fat burners?|trt\b|peptides?/], intro: () => 'At your age you don’t need supplements. Food does it all.', tips: [
    '**Steroids, SARMs and “test boosters”: never.** In teens they can stop you growing taller and cause acne, mood problems, and heart and liver damage. They can shut down your own hormones. Often illegal, often fake.',
    '**Protein powder isn’t needed.** Eggs, milk, yogurt, meat, fish, beans and peanut butter give you plenty.',
    '**Creatine:** doctors’ groups advise against it under 18. Skip it for now.',
    '**Pre-workout and energy drinks:** far too much caffeine for teens. They mess with your heart rate and your sleep.',
    '**Anything that promises fast muscle, height or a jawline in a pill is a scam.**',
    '**Want to get bigger?** 3 meals and 2 snacks with protein, train 3 times a week, sleep 9 hours. Boring, but it works.'], acts: [['Fuel check', 'tool:fuel']] },
  { id: 'train', s: [/work ?out|exercis\w*|gym|muscles?|get (strong|stronger|big|bigger|ripped|jacked|fit)|six ?pack|\babs\b|push-?ups?|pull-?ups?|lift(ing)? weights|bulk\w*|shoulders|biceps|chest/], m: [/\bstrong\w*\b/, /\btrain\w*\b/, /\bfit\b/], intro: () => 'Bodyweight training is perfect at your age: push-ups, squats, pull-ups, planks.', data: () => { const t = hooks.workoutTitle?.(); return t ? `Next up: **${t}** (about ${hooks.workoutMin?.()} min). ${S.work.log.length} workouts done so far.` : ''; }, tips: [
    '**Consistency beats intensity.** 3 workouts a week for months beats one crazy week.',
    '**Form first, then reps.** Slow and controlled. If your form breaks, end the set.',
    '**Progress a little each week:** one more rep, a harder version, or a shorter rest.',
    '**Abs come from strength plus a healthy body-fat level.** Planks and dead bugs build them. Don’t diet to see them while you’re growing.',
    '**Shoulders and back make the V shape:** pull-ups, rows and pike push-ups.',
    '**Rest days matter.** Muscles grow while you recover. Sleep and protein do the rest.',
    '**Weights are fine at your age with good coaching:** ask a PE teacher or coach to show you proper form, and skip max lifts.',
    '**Play a sport.** It’s training that doesn’t feel like training.'], acts: [['Start workout', 'tool:workout'], ['Fitness test', 'tool:test']] },
  { id: 'food', s: [/what (should|do) i eat|diet\w*|lose (weight|fat)|weight loss|calories?|too fat|i'?m fat|belly fat|body ?fat|healthy food|meal plan|junk food|fast food/], m: [/\bfood\b/, /\beat(ing)?\b/, /\bweight\b/], intro: () => 'At your age, food is fuel for growing. The goal is enough food and good balance, not eating less.', tips: [
    '**Three meals a day, plus snacks when you’re hungry.** Don’t skip breakfast.',
    '**Protein at every meal:** eggs, meat, fish, beans, yogurt, milk or tofu.',
    '**Fruit or veg with most meals.** Better skin and more energy.',
    '**Water is your main drink.** Soda and sweets are an occasional thing. Energy drinks: not at your age.',
    '**Never diet to look leaner or get a sharper jaw.** It can slow your growth and wreck your energy and mood. Get more active instead.',
    '**Worried about your weight?** Talk to a parent or your doctor: they can check your growth properly.'], acts: [['Fuel check', 'tool:fuel']] },
  { id: 'sleep', s: [/sleep\w*|tired|dark circles|eye bags|puffy|bed ?time|insomnia|can'?t fall asleep|stay up late|wake up|exhausted|nap\b/], intro: () => 'Sleep is the most underrated glow-up: skin, mood, growth, focus and muscle all depend on it. At your age you need 8–10 hours.', data: () => sleepLine(), tips: [
    '**Same bedtime and wake time every day,** weekends included (within an hour).',
    '**Screens off 45 minutes before bed.** Bright screens and scrolling keep your brain wired.',
    '**Charge your phone outside your bed,** ideally outside your room.',
    '**Cool, dark, quiet room.**',
    '**No caffeine after lunch,** including soda, iced tea and energy drinks.',
    '**Can’t fall asleep?** Try 4-7-8 breathing in bed.',
    '**Morning light:** open the curtains or step outside soon after waking. It sets your body clock.'], acts: [['4-7-8 breathing', 'tool:breathe']] },
  { id: 'focus', s: [/can'?t focus|focus\w*|concentrat\w*|procrastinat\w*|homework|study\w*|distracted|grades|exams?\b|school ?work/], intro: () => 'Focus is a skill. Here’s the setup that works:', data: () => S.n.focusMin ? `You’ve done **${S.n.focusMin} minutes** of focus blocks so far.` : '', tips: [
    '**Phone in another room,** or use phone-down mode on the focus timer.',
    '**25 minutes on, 5 off.** Start the timer before you feel ready.',
    '**Write the first tiny step:** “open the book to page 40.” Then do only that.',
    '**Hardest thing first,** while your brain is fresh.',
    '**Same place, same time** makes starting automatic.',
    '**Reward after, not during:** games and videos once the work is done.'], acts: [['Focus timer', 'tool:focus']] },
  { id: 'phone', s: [/screen ?time|addicted|addiction|too much (phone|tiktok|youtube|gaming|games)|scroll\w*|tiktok|instagram|snapchat|youtube|social media|doom ?scroll|gaming too much/], m: [/\bphone\b/], intro: () => 'Apps are designed by experts to keep you scrolling. Beat them with settings, not willpower:', tips: [
    '**App limits** for social apps and games (Settings → Screen Time → App Limits).',
    '**Downtime at night,** so only calls and the apps you choose work after bedtime.',
    '**Notifications off** for everything that isn’t a real person.',
    '**Social apps off your Home Screen.** You won’t open them on autopilot.',
    '**The grayscale trick:** gray apps are much less tempting.',
    '**Log your daily screen time** in the Focus tab and watch it come down.'], acts: [['Set up Screen Time', 'tool:screentime'], ['Focus tab', 'tab:focus']] },
  { id: 'stress', s: [/stress\w*|anxi\w*|nervous|panic\w*|worried|worry|overwhelm\w*|scared of (a |the )?(test|game|exam)|test anxiety|calm down/], intro: () => 'Nerves are your body getting ready for something that matters. You can turn the volume down:', tips: [
    '**Physiological sigh:** two breaths in through the nose, one long breath out. Do three. It works in under a minute.',
    '**Name it:** “I’m nervous because this matters to me.” Naming a feeling makes it smaller.',
    '**Prepare, then let it go.** Practice, then tell yourself you’ve done what you can.',
    '**Move:** a walk, a run, shooting hoops. Exercise burns off stress.',
    '**Talk to someone:** a friend, parent, teacher or school counselor. You don’t have to handle it alone.',
    '**If worry is there most days and stops you doing things,** tell a parent or doctor. Anxiety is really common and very treatable.'], acts: [['Breathing', 'tool:breathe']] },
  { id: 'sad', s: [/\bsad\b|depress\w*|lonely|alone|crying|cry\b|hate my ?self|hate my life|feel (empty|down|bad|worthless|nothing)|nobody (likes|cares)|unhappy|miserable/], intro: () => 'I’m sorry you’re feeling like this. It’s really common, and it doesn’t last forever.', tips: [
    '**Tell someone today:** a parent, relative, teacher, school counselor or friend. Saying it out loud helps more than you’d think.',
    '**Get outside and move,** even a 10-minute walk.',
    '**Sleep and food matter a lot for mood.**',
    '**Less scrolling,** especially at night.',
    '**Do one small thing you used to enjoy.**',
    '**Felt down most days for two weeks or more?** Please tell a parent or doctor. It’s something they can really help with.',
    `**If you ever think about hurting yourself,** talk to an adult right away, or call or text **988** (US) or Childline **0800 1111** (UK).`] },
  { id: 'bully', s: [/bull(y|ied|ies|ying)|made fun of|make fun of|laugh(ed|ing)? at me|pick(s|ed)? on me|call(s|ed)? me (ugly|names|fat|short)|teas(e|ed|ing) me|roast(ed|ing)? me|haters?|mean to me/], intro: () => 'Being bullied is never your fault, and you don’t have to deal with it alone.', tips: [
    '**Tell an adult you trust:** a parent, teacher or counselor. Schools have to act on bullying.',
    '**Online?** Don’t reply. Screenshot it, then block and report.',
    '**In person:** stay calm, say “Stop” firmly, and walk toward other people or an adult. Don’t fight: you could get hurt or be the one in trouble.',
    '**Stick with friends.** Bullies usually go after people who are alone.',
    '**What they say isn’t the truth about you.** It’s about them wanting power.',
    '**If you ever feel unsafe, tell an adult right away.**'] },
  { id: 'hygiene', s: [/smell\w*|\bstink\w*|deodorant|cologne|perfume|body odou?r|\bbo\b|hygiene|sweat\w*|bad breath|shower\w*/], intro: () => 'Smelling good is one of the easiest wins:', tips: [
    '**Shower every day,** and after sport. Soap on armpits, feet and groin.',
    '**Deodorant every morning** on dry armpits. Antiperspirant if you sweat a lot.',
    '**Fresh clothes:** clean socks and underwear daily, T-shirts after one wear or after sport.',
    '**Brush your teeth twice a day** and brush your tongue. Floss for fresher breath.',
    '**Cologne is optional:** 1–2 sprays max, on your chest or neck. If people smell you across the room, it’s too much.',
    '**Air out your sneakers** and wash your hoodie and pillowcase regularly.'] },
  { id: 'teeth', s: [/teeth|tooth|braces|whiten\w*|smile\b|invisalign|aligners?|orthodont\w*|dentist/], intro: () => 'A good smile makes a big difference in how people see you:', tips: [
    '**Brush twice a day for 2 minutes,** and floss once a day.',
    '**Dentist checkups every 6 months.**',
    '**Crooked teeth?** Ask your dentist about seeing an orthodontist. Early teens is the most common time for braces or aligners.',
    '**Whitening:** ask your dentist first. Strong whitening isn’t recommended while your teeth are still developing; whitening toothpaste is fine.',
    '**Cut down on soda and sour candy.** They wear down your enamel.',
    '**Practice a real smile,** the one that reaches your eyes. It looks much better in photos than a forced grin.'] },
  { id: 'posture', s: [/posture|chin tucks?|slouch\w*|hunch\w*|stand (up )?straight|forward head|neck pain|rounded shoulders/], intro: () => 'Posture changes how tall and confident you look faster than almost anything:', data: () => { const p = S.hist.posture[S.hist.posture.length - 1]; return p ? `Your last posture scan: **${Math.round(p.fha)}°** head forward (under 12° is good).` : 'You haven’t done a posture scan yet: it takes a side photo and measures it.'; }, tips: [
    '**Chin tucks, 2 × 10 a day:** glide your head straight back like making a double chin, hold 3 seconds.',
    '**Wall slides, 2 × 10:** back and arms against a wall, slide your arms up and down.',
    '**Phone at eye level.** Looking down at your phone is the biggest cause of head-forward posture.',
    '**Train your upper back:** rows and pull-ups pull your shoulders back.',
    '**Re-scan every two weeks** to see it change.'], acts: [['Posture scan', 'tool:posture']] },
  { id: 'voice', s: [/my voice|sound (more )?confident|speak (up|clearly|better)|public speaking|presentation|stutter\w*|mumbl\w*|talk (too )?(fast|quiet|quietly)/], intro: () => 'How you speak changes how people hear you. The quick wins:', data: () => { const v = S.hist.voice[S.hist.voice.length - 1]; return v ? `Your last voice practice: **${(Math.round(v.score * 10) / 10).toFixed(1)}/10**, ${v.wpm} words a minute.` : ''; }, tips: [
    '**Slow down.** 120–165 words a minute is easy to follow. Nerves make everyone speed up.',
    '**Project.** Speak to the back of the room, from your chest, not your throat.',
    '**Finish sentences strongly.** Don’t fade out or go up at the end like a question.',
    '**Pause instead of saying “um”.** A pause sounds confident; fillers don’t.',
    '**Vary your pitch.** A flat voice sounds bored, even when you’re not.',
    '**Voice cracking?** Totally normal while your voice changes. It settles down.'], acts: [['Voice practice', 'tool:voice']] },
  { id: 'shave', s: [/shav(e|ing)|mustache|moustache|facial hair|beard|stubble|razor|unibrow|eyebrows?/], intro: () => 'Facial hair and eyebrows:', tips: [
    '**When to start shaving?** When the hair bothers you. Ask a parent or older relative to show you the first time.',
    '**How:** wet your face with warm water, use shaving gel, shave with the direction the hair grows, rinse, then moisturize. A trimmer works too.',
    '**Patchy mustache?** Shaving it usually looks cleaner than growing it.',
    '**Myth:** shaving doesn’t make hair grow back thicker or darker.',
    '**Unibrow:** a barber can tidy it in seconds, or pluck just the middle with tweezers. Don’t thin out the rest.'] },
  { id: 'motivation', s: [/motivat\w*|lazy|give up|gave up|giving up|keep quitting|consisten\w*|quit\b|lost my streak|broke my streak|missed (a|my) (day|workout)|can'?t stick|discipline|no energy to/], intro: () => 'Motivation comes after you start, not before.', data: () => { const s = streak(); return s ? `You’re on a **${s}-day streak**. Protect it.` : 'Your streak is at 0, which means today is day 1.'; }, tips: [
    '**Do 2 minutes.** Tell yourself you can stop after 2 minutes. You usually won’t.',
    '**Missed a day? Never miss two.** One day off is nothing. Two starts a new habit.',
    '**Shrink the task:** one push-up, wash your face, open the book. Tiny counts.',
    '**Look at how far you’ve come:** your level, workouts done, focus minutes.',
    '**Make it automatic:** same time, same place, right after something you already do.'], acts: [['My plan', 'tab:plan']] },
  { id: 'vape', s: [/vap(e|ing)|juul|nicotine|smok(e|ing)|cigarettes?|weed|alcohol|drunk|drinking (beer|alcohol)/], intro: () => 'Straight talk: nicotine, alcohol and weed hit hardest while your brain and body are still developing.', tips: [
    '**Vaping and smoking** dry out your skin, stain your teeth, wreck your breath, and hurt your fitness. Nicotine is very addictive, and quitting gets harder the younger you start.',
    '**Want to quit?** Talk to a doctor or a parent. In the US you can text **DITCHVAPE** to **88709** for free help.',
    '**Alcohol and weed** mess with sleep, memory, motivation and growth at your age.',
    '**Saying no is easier with a line ready:** “Nah, I’ve got training tomorrow.”'] },
];
for (const t of T) for (const key of ['s', 'm']) if (t[key]) t[key] = t[key].map(r => r.source.startsWith('^') ? r : new RegExp('\\b(?:' + r.source + ')', r.flags));
const MORE = /^(more|more tips|another|another one|next|what else|go on|keep going|tell me more|anything else|and\??|ok and|more please|continue)$/;

// ---------- answers from his own data ----------
function progress() {
  const li = levelInfo(S.xp), st = streak(), ds = dayStats(today()), a = areasNow() || {};
  const order = AREA_IDS.filter(k => a[k] != null).sort((x, y) => a[y] - a[x]);
  const wk = (() => { const m = new Date(); m.setDate(m.getDate() - 6); const k = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`; return S.work.log.filter(l => l.date >= k).length; })();
  const lines = [`**${li.label}**, ${li.into} of ${li.need} XP to the next level.`,
    st ? `**Streak:** ${st} ${st === 1 ? 'day' : 'days'}.` : '**Streak:** 0. Finish 70% of today’s plan to start one.',
    ds.total ? `**Today:** ${ds.done} of ${ds.total} tasks done.` : '',
    `**Workouts:** ${S.work.log.length} in total, ${wk} in the last 7 days.`,
    S.n.focusMin ? `**Focus:** ${S.n.focusMin} minutes in total.` : ''];
  if (order.length > 1) lines.push(`**Strongest area:** ${AREAS[order[0]].name}. **Most room to grow:** ${AREAS[order[order.length - 1]].name}.`);
  const o = S.hist.outfit, p = S.hist.posture, v = S.hist.voice;
  if (o.length > 1) lines.push(`**Outfits:** ${o[o.length - 1].score.toFixed(1)}/10 last time${o[o.length - 1].score > o[0].score ? `, up from ${o[0].score.toFixed(1)}` : ''}.`);
  if (p.length > 1) lines.push(`**Posture:** ${Math.round(p[p.length - 1].fha)}° head forward${p[p.length - 1].fha < p[0].fha ? `, down from ${Math.round(p[0].fha)}°` : ''}.`);
  if (v.length > 1) lines.push(`**Voice:** ${v[v.length - 1].score.toFixed(1)}/10 last time.`);
  const coach = ds.total && ds.done / ds.total >= 0.7 ? 'Today’s already a win. Keep it rolling.' : st >= 3 ? 'Don’t break the chain today.' : 'Best next step: open your plan and tick one task now.';
  return lines.filter(Boolean).join('\n') + '\n\n' + coach;
}
function sleepLine() {
  if (!P?.bed || !P?.wake) return '';
  const [bh, bm] = P.bed.split(':').map(Number), [wh, wm] = P.wake.split(':').map(Number);
  const mins = ((wh * 60 + wm) - (bh * 60 + bm) + 1440) % 1440, h = Math.round(mins / 6) / 10;
  return `Your plan: asleep by **${P.bed}**, up at **${P.wake}**. That’s **${h} hours**.${h < 8 ? ' That’s under 8: try moving bedtime 15 minutes earlier each week.' : ' Right on target.'}`;
}

// ---------- matching ----------
const norm = s => String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/\bu\b/g, 'you').replace(/\bur\b/g, 'your').replace(/\bim\b/g, "i'm").replace(/\bdont\b/g, "don't").replace(/\bcant\b/g, "can't").replace(/[^\w'\s-]/g, ' ').replace(/\s+/g, ' ').trim();
function topicFor(q) {
  let best = null, bs = 0;
  for (const t of T) {
    let sc = 0;
    for (const r of t.s || []) if (r.test(q)) sc += 3;
    for (const r of t.m || []) if (r.test(q)) sc += 1;
    if (sc > bs) { bs = sc; best = t; }
  }
  return best;
}
const OPEN = { hype: ['Let’s go.', 'Good question.', 'Love that you asked.', ''], calm: ['Good question.', 'Sure.', ''], straight: [''] };
function answer(raw) {
  const q = norm(raw);
  if (CRISIS.test(q)) return { html: SAFE.crisis(), safe: true };
  if (ABUSE.test(q)) return { html: SAFE.abuse(), safe: true };
  if (EATING.test(q)) return { html: SAFE.eating(), safe: true };
  if (MORE.test(q)) {
    const t = T.find(x => x.id === ctx.topic);
    if (t && ctx.shown < t.tips.length) return tipsReply(t, false);
    return { html: fmt('That’s all I’ve got on that one. Ask me something else, or pick a topic:'), acts: ['Confidence', 'Clear skin', 'Get stronger', 'Style tips'].map(x => [x, 'ask:' + x]) };
  }
  const t = topicFor(q);
  if (!t) {
    ctx = { topic: null, shown: 0 };
    return { html: fmt(`I’m not sure about that one${P?.name ? ', ' + P.name : ''}. I’m a simple coach that runs on your phone, not an online AI, so I know some topics really well and others not at all.\n\nTry asking about one of these, or say it a different way:`), acts: ['Confidence', 'Clear skin', 'Best haircut', 'Get stronger', 'Sleep', 'Talking to my crush'].map(x => [x, 'ask:' + x]) };
  }
  return tipsReply(t, true);
}
function tipsReply(t, first) {
  const start = first ? 0 : ctx.shown, n = first ? 3 : 4, part = t.tips.slice(start, start + n);
  ctx = { topic: t.id, shown: start + part.length };
  let txt = '';
  if (first) {
    const open = t.tips.length && !['hello', 'thanks', 'bye', 'help', 'progress', 'sad', 'bully', 'rateme', 'explicit'].includes(t.id) ? pick(OPEN[P?.tone] || OPEN.hype) : '';
    const intro = typeof t.intro === 'function' ? t.intro() : t.intro;
    txt = [open, intro].filter(Boolean).join(' ');
    const dl = t.data?.(); if (dl) txt += '\n\n' + dl;
  } else txt = 'More:';
  if (part.length) txt += '\n\n' + part.map((x, i) => `${start + i + 1}. ${x}`).join('\n\n');
  const acts = [...(t.acts || [])];
  if (ctx.shown < t.tips.length) acts.unshift([`More tips (${t.tips.length - ctx.shown})`, 'ask:More tips']);
  return { html: fmt(txt), acts };
}

// ---------- the view ----------
const welcome = () => ({ who: 'bot', html: fmt(`Hey${P?.name ? ' ' + P.name : ''}, I’m your coach. Ask me anything about looking better, style, skin, hair, training, confidence, friends, focus or sleep, or tap a topic below.\n\nEverything you type stays on this phone. I’m not a person or an online AI, so for anything serious, talk to a parent or another adult you trust.`) });
const actBtn = ([label, target]) => {
  const i = target.indexOf(':'), kind = target.slice(0, i), v = target.slice(i + 1);
  if (kind === 'tool') return `<button data-act="tool" data-tool="${esc(v)}">${esc(label)}</button>`;
  if (kind === 'tab') return `<button data-act="tab" data-tab="${esc(v)}">${esc(label)}</button>`;
  return `<button data-act="ask" data-q="${esc(v)}">${esc(label)}</button>`;
};
const msgHtml = m => m.who === 'me' ? `<div class="msg me">${esc(m.text)}</div>`
  : `<div class="msg bot${m.safe ? ' safe' : ''}">${m.html}${m.acts?.length ? `<div class="mact">${m.acts.map(actBtn).join('')}</div>` : ''}</div>`;
export function renderCoach() {
  const h = hist();
  if (!h.length) { h.push(welcome()); persist(); }
  $('v-coach').innerHTML = `<div class="hello chathead"><div><p class="eyebrow">Private · runs on this phone</p><h1>Coach</h1></div>${h.length > 1 ? '<button class="ghost" data-act="chatClear">Clear chat</button>' : ''}</div>
    <div class="chat"><div class="msgs" id="msgs" aria-live="polite">${h.map(msgHtml).join('')}</div></div>
    <div class="dock"><div class="qchips">${CHIPS.map(c => `<button data-act="ask" data-q="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <form class="composer" id="composer"><input id="c-in" placeholder="Ask your coach…" autocomplete="off" enterkeyhint="send" maxlength="300" aria-label="Message"><button type="submit" aria-label="Send">${ICON.send}</button></form></div>`;
  requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight));
}
function send(text) {
  text = String(text || '').trim();
  if (!text || typing) return;
  const h = hist(), box = $('msgs');
  h.push({ who: 'me', text }); persist();
  if (!box) return;
  box.insertAdjacentHTML('beforeend', msgHtml({ who: 'me', text }) + '<div class="msg bot typing" id="typing"><i></i><i></i><i></i></div>');
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  typing = true;
  const r = answer(text);
  setTimeout(() => {
    typing = false;
    const m = { who: 'bot', html: r.html, acts: r.acts, safe: r.safe };
    h.push(m); persist();
    $('typing')?.remove();
    if (!$('msgs')) return;
    $('msgs').insertAdjacentHTML('beforeend', msgHtml(m));
    const last = $('msgs').lastElementChild;
    window.scrollTo({ top: last.offsetTop - 90, behavior: 'smooth' });
    const head = document.querySelector('.chathead'); if (head && !head.querySelector('[data-act="chatClear"]')) head.insertAdjacentHTML('beforeend', '<button class="ghost" data-act="chatClear">Clear chat</button>');
  }, r.safe ? 150 : 450 + Math.min(500, text.length * 8));
}
ACT.ask = el => send(el.dataset.q);
ACT.chatClear = () => { if (!confirm('Clear this chat?')) return; H = []; ctx = { topic: null, shown: 0 }; persist(); renderCoach(); };
document.addEventListener('submit', e => {
  if (e.target.id !== 'composer') return;
  e.preventDefault();
  const i = $('c-in'); const v = i.value; i.value = ''; send(v);
});
