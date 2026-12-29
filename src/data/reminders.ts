import { ReminderItem, ReminderTone, ReminderTrigger } from '../types';

export const REMINDER_BANK: ReminderItem[] = [
  // ========================
  // 1. morning_workout
  // ========================
  {
    id: 'mw_hf_1',
    trigger: 'morning_workout',
    tone: 'hinglish_funny',
    title: 'Iron Bula Raha Hai!',
    message: 'Uth ja sher! Blanket se PR nahi tutega, gym ja aur barbell ko thoda pyaar de.',
  },
  {
    id: 'mw_hf_2',
    trigger: 'morning_workout',
    tone: 'hinglish_funny',
    title: 'Snooze Mat Dabao',
    message: 'Subah 5 minute extra sone se biceps 5 inch nahi badhenge. Chalo pre-workout uthao!',
  },
  {
    id: 'mw_sc_1',
    trigger: 'morning_workout',
    tone: 'strict_coach',
    title: 'Execute Session',
    message: 'Discipline starts before motivation shows up. Lace up and hit your first working set.',
  },
  {
    id: 'mw_sc_2',
    trigger: 'morning_workout',
    tone: 'strict_coach',
    title: 'Non-Negotiable Hour',
    message: 'Your competitors are already under the bar. No excuses—log your warm-up now.',
  },
  {
    id: 'mw_en_1',
    trigger: 'morning_workout',
    tone: 'pure_english',
    title: 'Ready to Train',
    message: 'Today’s workout is loaded with your previous bests. Show up and chase one more rep.',
  },
  {
    id: 'mw_en_2',
    trigger: 'morning_workout',
    tone: 'pure_english',
    title: 'Fresh Start',
    message: 'A focused 55-minute session sets the tone for your entire day. Let’s build momentum.',
  },

  // ========================
  // 2. protein_lagging
  // ========================
  {
    id: 'pl_hf_1',
    trigger: 'protein_lagging',
    tone: 'hinglish_funny',
    title: 'Protein Kidhar Hai Bhai?',
    message: 'Bhai protein kahan hai? Sirf roti-sabzi se biceps nahi banenge! Eggs ya whey shake banao.',
  },
  {
    id: 'pl_hf_2',
    trigger: 'protein_lagging',
    tone: 'hinglish_funny',
    title: 'Gains Alert!',
    message: 'Muscles ro rahe hain! Half day nikal gaya aur protein abhi bhi picnic pe hai. Paneer ya chicken lao!',
  },
  {
    id: 'pl_sc_1',
    trigger: 'protein_lagging',
    tone: 'strict_coach',
    title: 'Protein Deficit',
    message: 'You are behind on protein past mid-day. Prioritize 35–45g in your next meal or you waste the session.',
  },
  {
    id: 'pl_sc_2',
    trigger: 'protein_lagging',
    tone: 'strict_coach',
    title: 'Hit Your Target',
    message: 'No protein, no recovery. Scan your next meal and lock in at least 40g right now.',
  },
  {
    id: 'pl_en_1',
    trigger: 'protein_lagging',
    tone: 'pure_english',
    title: 'Protein Check-In',
    message: 'Your protein intake is trailing behind target today. A shake, Greek yogurt, or eggs will close the gap.',
  },
  {
    id: 'pl_en_2',
    trigger: 'protein_lagging',
    tone: 'pure_english',
    title: 'Fuel Your Muscle Repair',
    message: 'You are under 50% of your daily protein goal. Adding a lean protein source now keeps recovery on track.',
  },

  // ========================
  // 3. steps_evening
  // ========================
  {
    id: 'se_hf_1',
    trigger: 'steps_evening',
    tone: 'hinglish_funny',
    title: 'Sofa Chhodo Boss!',
    message: 'Shaam ho gayi aur steps abhi half bhi nahi? Reels scroll karne se calories burn nahi hoti, chalo 15 min walk!',
  },
  {
    id: 'se_hf_2',
    trigger: 'steps_evening',
    tone: 'hinglish_funny',
    title: 'Digest Karo Yaar',
    message: 'Dinner ke baad seedha bed pe crash mat hona. Ek chhoti si evening walk maar le, knees aur gut dono khush!',
  },
  {
    id: 'se_sc_1',
    trigger: 'steps_evening',
    tone: 'strict_coach',
    title: 'Step Target Behind',
    message: 'Over half the day is gone and your NEAT is low. Put your phone down and walk 2,500 steps immediately.',
  },
  {
    id: 'se_sc_2',
    trigger: 'steps_evening',
    tone: 'strict_coach',
    title: 'Move Your Feet',
    message: 'Daily movement is non-negotiable for recovery and fat loss. Finish strong before sunset.',
  },
  {
    id: 'se_en_1',
    trigger: 'steps_evening',
    tone: 'pure_english',
    title: 'Evening Walk Window',
    message: 'You are behind your step target for the day. A brisk 20-minute walk with a podcast will get you close.',
  },
  {
    id: 'se_en_2',
    trigger: 'steps_evening',
    tone: 'pure_english',
    title: 'Light Movement Boost',
    message: 'A short evening stroll aids digestion, lowers stress, and keeps your daily activity streak alive.',
  },

  // ========================
  // 4. water_check
  // ========================
  {
    id: 'wc_hf_1',
    trigger: 'water_check',
    tone: 'hinglish_funny',
    title: 'Paani Piyo Cactus!',
    message: 'Bhai tu insaan hai ya cactus? Ek 500ml ka ghoont maar, pump aur dimaag dono sharp honge!',
  },
  {
    id: 'wc_hf_2',
    trigger: 'water_check',
    tone: 'hinglish_funny',
    title: 'Hydration Emergency',
    message: 'Creatine bina paani ke sirf expensive powder hai. Bottle uthao aur +500ml tap karo!',
  },
  {
    id: 'wc_sc_1',
    trigger: 'water_check',
    tone: 'strict_coach',
    title: 'Hydrate Immediately',
    message: 'Even 2% dehydration drops your strength and focus. Drink 500ml right now and log it.',
  },
  {
    id: 'wc_sc_2',
    trigger: 'water_check',
    tone: 'strict_coach',
    title: 'Fluid Lagging',
    message: 'Your hydration is below pace. Stop waiting until you feel thirsty—drink up.',
  },
  {
    id: 'wc_en_1',
    trigger: 'water_check',
    tone: 'pure_english',
    title: 'Hydration Reminder',
    message: 'Take a quick water break—tapping +500ml now keeps joint lubrication and energy steady.',
  },
  {
    id: 'wc_en_2',
    trigger: 'water_check',
    tone: 'pure_english',
    title: 'Stay Hydrated',
    message: 'You are slightly behind on fluids today. A tall glass of water now pays off in your next workout.',
  },

  // ========================
  // 5. late_night_sleep
  // ========================
  {
    id: 'ls_hf_1',
    trigger: 'late_night_sleep',
    tone: 'hinglish_funny',
    title: 'So Ja Muscle Banao',
    message: 'Raat ko 11 baje gym meme dekhne se growth hormone nahi aata. Phone silent kar aur so ja bhai!',
  },
  {
    id: 'ls_hf_2',
    trigger: 'late_night_sleep',
    tone: 'hinglish_funny',
    title: 'Bedtime Alert!',
    message: 'Gym me tod-fod ho gayi, ab repair bed pe hoti hai. Lights off karo warna kal HRV bolega "sorry bro".',
  },
  {
    id: 'ls_sc_1',
    trigger: 'late_night_sleep',
    tone: 'strict_coach',
    title: 'Lights Out Protocol',
    message: 'Sleep is your #1 legal performance enhancer. Power down screens and lock in 7.5+ hours.',
  },
  {
    id: 'ls_sc_2',
    trigger: 'late_night_sleep',
    tone: 'strict_coach',
    title: 'Protect Tomorrow’s Readiness',
    message: 'Every late scroll steals recovery from tomorrow’s lifts. Go to sleep now.',
  },
  {
    id: 'ls_en_1',
    trigger: 'late_night_sleep',
    tone: 'pure_english',
    title: 'Wind-Down Time',
    message: 'Dim the screen and aim for 7–8 hours of quality sleep so your muscles and HRV rebound overnight.',
  },
  {
    id: 'ls_en_2',
    trigger: 'late_night_sleep',
    tone: 'pure_english',
    title: 'Recovery Begins in Bed',
    message: 'Great workouts only turn into progress when you sleep deeply. Time to rest up.',
  },

  // ========================
  // 6. missed_yesterday
  // ========================
  {
    id: 'my_hf_1',
    trigger: 'missed_yesterday',
    tone: 'hinglish_funny',
    title: 'Never Miss Twice Bhai!',
    message: 'Kal rest ho gaya? Koi scene nahi! Aaj double energy se aaja—ek miss slip hota hai, do miss aadat!',
  },
  {
    id: 'my_hf_2',
    trigger: 'missed_yesterday',
    tone: 'hinglish_funny',
    title: 'Comeback Time',
    message: 'Aaj gym jaake apni streak ko wapas zinda kar. Kal ka cheat day maaf, aaj ka comeback pakka!',
  },
  {
    id: 'my_sc_1',
    trigger: 'missed_yesterday',
    tone: 'strict_coach',
    title: 'Never Miss Twice',
    message: 'Yesterday is gone. Do not let one skipped day become a broken week. Show up today.',
  },
  {
    id: 'my_sc_2',
    trigger: 'missed_yesterday',
    tone: 'strict_coach',
    title: 'Protect the Streak',
    message: 'Anti-fragile athletes bounce back in 24 hours. Get your session and protein in today.',
  },
  {
    id: 'my_en_1',
    trigger: 'missed_yesterday',
    tone: 'pure_english',
    title: 'Bounce Back Today',
    message: 'You missed yesterday, and that is completely okay. Follow the Never Miss Twice rule and win today.',
  },
  {
    id: 'my_en_2',
    trigger: 'missed_yesterday',
    tone: 'pure_english',
    title: 'Reset Your Momentum',
    message: 'Consistency is built by returning quickly. Even a shorter focused workout today keeps your habit strong.',
  },

  // ========================
  // 7. post_workout_recovery
  // ========================
  {
    id: 'pr_hf_1',
    trigger: 'post_workout_recovery',
    tone: 'hinglish_funny',
    title: 'Shabaash Tiger!',
    message: 'Session khatam, pump solid! Ab jaldi whey ya eggs maar aur 10 minute stretch kar—aaj ka kaam ho gaya!',
  },
  {
    id: 'pr_sc_1',
    trigger: 'post_workout_recovery',
    tone: 'strict_coach',
    title: 'Refuel Window Open',
    message: 'Training complete. Hit 35g+ protein, rehydrate 500ml, and protect tonight’s sleep.',
  },
  {
    id: 'pr_en_1',
    trigger: 'post_workout_recovery',
    tone: 'pure_english',
    title: 'Great Session Logged',
    message: 'Nice work today! Prioritize a protein-rich meal, water, and light mobility to speed up recovery.',
  },
];

export function pickReminder(trigger: ReminderTrigger, tone: ReminderTone, seed?: number): ReminderItem {
  const matches = REMINDER_BANK.filter((r) => r.trigger === trigger && r.tone === tone);
  const pool = matches.length > 0 ? matches : REMINDER_BANK.filter((r) => r.trigger === trigger);
  const idx = seed !== undefined ? Math.abs(seed) % pool.length : Math.floor(Math.random() * pool.length);
  return pool[idx];
}
