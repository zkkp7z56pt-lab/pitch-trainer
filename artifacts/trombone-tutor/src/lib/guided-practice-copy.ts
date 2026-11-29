import type {LanguageCode} from '@/lib/locales';
import type {GuidedStep} from '@/lib/guided-practice';

export type GuidedCopy={
  eyebrow:string;title:string;intro:string;time:string;
  stepNames:Record<GuidedStep,string>;goals:Record<GuidedStep,string>;
  stepOf:(n:number,total:number)=>string;progressLabel:string;
  start:string;breakBtn:string;resume:string;next:string;skip:string;exit:string;restart:string;
  skipHint:string;waiting:string;ready:string;
  breakTitle:string;breakText:string;
  finishedTitle:string;exitedTitle:string;summaryIntro:string;allSkipped:string;someDone:(n:number)=>string;
  outcome:{completed:string;skipped:string;pending:string};
  melodyStays:string;missions:string;tips:string;
  entryTitle:string;entryText:string;entryCta:string;toolLabel:(s:string)=>string;
};

const en:GuidedCopy={
  eyebrow:'Guided practice',title:'Three little steps',intro:'Play, listen and make music together. A grown-up can sit beside you.',
  time:'About 3 to 5 minutes. Take a break or skip a step any time.',
  stepNames:{warmup:'Warm-up',echo:'Echo',compose:'Compose'},
  goals:{
    warmup:'Choose an easy note you know. Play it in tune for about 3 seconds.',
    echo:'Listen to a short tune. Repeat one round correctly.',
    compose:'Make or change a small tune with at least 2 notes. Listen until it finishes.'},
  stepOf:(n,t)=>`Step ${n} of ${t}`,progressLabel:'Practice steps',
  start:'Start',breakBtn:'Take a break',resume:'Keep going',next:'Next step',skip:'Skip this step',exit:'Stop for today',restart:'Start again',
  skipHint:'No microphone? You can skip this step.',waiting:'Try the goal. Next unlocks when you reach it.',ready:'Goal reached! Tap Next step when you are ready.',
  breakTitle:'Break time',breakText:'Shake out your arms and breathe. Your step waits for you.',
  finishedTitle:'Session finished',exitedTitle:'Practice stopped',summaryIntro:'Here is what you did:',
  allSkipped:'All steps were skipped. That is fine. Try one again another day.',
  someDone:n=>n===1?'You finished 1 step. Well played!':`You finished ${n} steps. Well played!`,
  outcome:{completed:'Done',skipped:'Skipped',pending:'Not tried'},
  melodyStays:'Your melody is still in Composer.',missions:'Mini Missions',tips:'Practice Tips',
  entryTitle:'Guided practice',entryText:'Warm-up, Echo and Compose in one gentle session.',entryCta:'Start guided practice',
  toolLabel:s=>`${s} tool`,
};
const fr:GuidedCopy={
  eyebrow:'Pratique guidée',title:'Trois petites étapes',intro:'Joue, écoute et fais de la musique ensemble. Un adulte peut s’asseoir à côté de toi.',
  time:'Environ 3 à 5 minutes. Fais une pause ou passe une étape quand tu veux.',
  stepNames:{warmup:'Échauffement',echo:'Écho',compose:'Composer'},
  goals:{
    warmup:'Choisis une note facile que tu connais. Joue-la juste pendant environ 3 secondes.',
    echo:'Écoute un petit air. Répète un tour correctement.',
    compose:'Crée ou change un petit air avec au moins 2 notes. Écoute jusqu’à la fin.'},
  stepOf:(n,t)=>`Étape ${n} sur ${t}`,progressLabel:'Étapes de pratique',
  start:'Commencer',breakBtn:'Faire une pause',resume:'Continuer',next:'Étape suivante',skip:'Passer cette étape',exit:'Arrêter pour aujourd’hui',restart:'Recommencer',
  skipHint:'Pas de micro ? Tu peux passer cette étape.',waiting:'Essaie le but. Le bouton suivant s’ouvre quand tu l’atteins.',ready:'But atteint ! Appuie sur Étape suivante quand tu es prêt.',
  breakTitle:'C’est la pause',breakText:'Secoue tes bras et respire. Ton étape t’attend.',
  finishedTitle:'Séance terminée',exitedTitle:'Pratique arrêtée',summaryIntro:'Voici ce que tu as fait :',
  allSkipped:'Toutes les étapes ont été passées. Ce n’est pas grave. Réessaie un autre jour.',
  someDone:n=>n===1?'Tu as fini 1 étape. Bien joué !':`Tu as fini ${n} étapes. Bien joué !`,
  outcome:{completed:'Fait',skipped:'Passé',pending:'Pas essayé'},
  melodyStays:'Ta mélodie reste dans le compositeur.',missions:'Mini-missions',tips:'Conseils de pratique',
  entryTitle:'Pratique guidée',entryText:'Échauffement, Écho et Composer dans une séance douce.',entryCta:'Commencer la pratique guidée',
  toolLabel:s=>`Outil ${s}`,
};
const de:GuidedCopy={
  eyebrow:'Geführtes Üben',title:'Drei kleine Schritte',intro:'Spiele, höre zu und mache gemeinsam Musik. Ein Erwachsener kann neben dir sitzen.',
  time:'Etwa 3 bis 5 Minuten. Mache jederzeit eine Pause oder überspringe einen Schritt.',
  stepNames:{warmup:'Aufwärmen',echo:'Echo',compose:'Komponieren'},
  goals:{
    warmup:'Wähle einen leichten Ton, den du kennst. Spiele ihn etwa 3 Sekunden sauber.',
    echo:'Höre eine kurze Melodie. Spiele eine Runde richtig nach.',
    compose:'Mache oder ändere eine kleine Melodie mit mindestens 2 Tönen. Höre zu, bis sie fertig ist.'},
  stepOf:(n,t)=>`Schritt ${n} von ${t}`,progressLabel:'Übungsschritte',
  start:'Los geht’s',breakBtn:'Pause machen',resume:'Weitermachen',next:'Nächster Schritt',skip:'Schritt überspringen',exit:'Für heute aufhören',restart:'Neu beginnen',
  skipHint:'Kein Mikrofon? Du kannst diesen Schritt überspringen.',waiting:'Versuche das Ziel. Weiter geht es, wenn du es erreichst.',ready:'Ziel erreicht! Tippe auf Nächster Schritt, wenn du bereit bist.',
  breakTitle:'Pausenzeit',breakText:'Schüttle die Arme aus und atme. Dein Schritt wartet auf dich.',
  finishedTitle:'Übung beendet',exitedTitle:'Übung gestoppt',summaryIntro:'Das hast du gemacht:',
  allSkipped:'Alle Schritte wurden übersprungen. Das ist in Ordnung. Versuche es an einem anderen Tag.',
  someDone:n=>n===1?'Du hast 1 Schritt geschafft. Gut gespielt!':`Du hast ${n} Schritte geschafft. Gut gespielt!`,
  outcome:{completed:'Geschafft',skipped:'Übersprungen',pending:'Nicht versucht'},
  melodyStays:'Deine Melodie bleibt im Komponisten erhalten.',missions:'Mini-Missionen',tips:'Übetipps',
  entryTitle:'Geführtes Üben',entryText:'Aufwärmen, Echo und Komponieren in einer ruhigen Übung.',entryCta:'Geführtes Üben starten',
  toolLabel:s=>`Werkzeug ${s}`,
};
const lb:GuidedCopy={
  eyebrow:'Gefouert Üben',title:'Dräi kleng Schrëtt',intro:'Spill, lauschter a maacht zesumme Musek. En Erwuessenen kann nieft dir sëtzen.',
  time:'Ongeféier 3 bis 5 Minutten. Maach ëmmer eng Paus oder spréng e Schrëtt iwwer.',
  stepNames:{warmup:'Opwiermen',echo:'Echo',compose:'Komponéieren'},
  goals:{
    warmup:'Wiel en einfachen Toun, deen s du kenns. Spill en ongeféier 3 Sekonnen propper.',
    echo:'Lauschter eng kuerz Melodie. Spill eng Ronn richteg no.',
    compose:'Maach oder änner eng kleng Melodie mat mindestens 2 Téin. Lauschter bis se fäerdeg ass.'},
  stepOf:(n,t)=>`Schrëtt ${n} vun ${t}`,progressLabel:'Übungsschrëtt',
  start:'Lass',breakBtn:'Paus maachen',resume:'Weidermaachen',next:'Nächste Schrëtt',skip:'Schrëtt iwwersprangen',exit:'Fir haut ophalen',restart:'Nei ufänken',
  skipHint:'Kee Mikro? Du kanns dëse Schrëtt iwwersprangen.',waiting:'Prouf d’Zil. Weider geet et, wann s du et erreechs.',ready:'Zil erreecht! Tipp dann op Nächste Schrëtt, wann s du prett bass.',
  breakTitle:'Pausenzäit',breakText:'Rëselt d’Äerm a schnauft. Däi Schrëtt waart op dech.',
  finishedTitle:'Übung fäerdeg',exitedTitle:'Übung gestoppt',summaryIntro:'Dat hues du gemaach:',
  allSkipped:'All Schrëtt goufen iwwersprongen. Dat ass an der Rei. Prouf et en aneren Dag nach eng Kéier.',
  someDone:n=>n===1?'Du hues 1 Schrëtt gepackt. Gutt gespillt!':`Du hues ${n} Schrëtt gepackt. Gutt gespillt!`,
  outcome:{completed:'Gepackt',skipped:'Iwwersprongen',pending:'Net probéiert'},
  melodyStays:'Deng Melodie bleift am Komponist.',missions:'Mini-Missiounen',tips:'Tippe fir ze üben',
  entryTitle:'Gefouert Üben',entryText:'Opwiermen, Echo a Komponéieren an enger roueger Übung.',entryCta:'Gefouert Üben ufänken',
  toolLabel:s=>`Tool ${s}`,
};
const ALL:Record<LanguageCode,GuidedCopy>={en,fr,de,lb};
export function guidedCopy(language:LanguageCode):GuidedCopy{return ALL[language]??en;}
