import type {LanguageCode} from '@/lib/locales';

export type TipLink = 'pitch'|'composer'|'echo'|'missions';
export interface Tip { title:string; text:string; link?:TipLink }
export interface PracticeTipsCopy {
  eyebrow:string; title:string; intro:string;
  jump:string; studentJump:string; parentJump:string;
  studentHeading:string; studentNote:string;
  parentHeading:string; parentNote:string;
  student:Tip[]; parent:Tip[];
  safetyTitle:string; safetyText:string;
  modesHeading:string;
  openLabel:(mode:string)=>string;
  closing:string;
}

const en:PracticeTipsCopy = {
  eyebrow:'Practice tips', title:'Little steps, happy sounds',
  intro:'Tips for young brass players, and for the grown-ups beside them.',
  jump:'Jump to', studentJump:'For students', parentJump:'For parents',
  studentHeading:'For students', studentNote:'Read these together with a grown-up.',
  parentHeading:'For parents', parentNote:'How to help, sitting right beside your child.',
  student:[
    {title:'A few minutes is enough',text:'Play a little, often. Take a break when you need one.'},
    {title:'Start with easy notes',text:'Play the notes your teacher showed you first.'},
    {title:'Sit or stand comfortably',text:'Tall back, soft shoulders, instrument resting gently.'},
    {title:'Breathe softly',text:'Take a calm breath. No pushing, no puffing hard.'},
    {title:'Listen first, then play',text:'Hear the note, sing it in your head, then play it.',link:'pitch'},
    {title:'Watch the needle calmly',text:'If it moves, that is fine. Move your note gently toward the middle.',link:'pitch'},
    {title:'Go slowly',text:'Slow is a great way to learn. Speed comes later by itself.'},
    {title:'Have fun',text:'Make up a little tune or play a sound game.',link:'composer'},
  ],
  parent:[
    {title:'Choose the right instrument and clef',text:'Check the instrument menu matches your child’s instrument and the clef their teacher uses.'},
    {title:'A steady device, a quiet room',text:'Place the phone or tablet on a table or stand, away from TV and other noise.'},
    {title:'Help with the microphone',text:'When the browser asks for microphone access, help your child allow it.'},
    {title:'Comfortable reference volume',text:'Play the reference note at a gentle volume, then stop it before your child plays to match.',link:'pitch'},
    {title:'Praise effort, not scores',text:'Celebrate small progress. Avoid comparing scores, levels or other children.',link:'missions'},
    {title:'Let your child lead',text:'Let them choose tunes in Composer and play with Echo in their own way.',link:'echo'},
    {title:'Follow the teacher',text:'The teacher’s advice comes first: notes, range and how long to practise.'},
    {title:'No forcing',text:'Never push for longer, higher or louder playing. Missions can wait for another day.'},
  ],
  safetyTitle:'Safety first',
  safetyText:'If your mouth, lips or body hurt, or you feel dizzy, stop playing and tell an adult.',
  modesHeading:'Ready to play?',
  openLabel:m=>`Open ${m}`,
  closing:'Every short practice counts.',
};

const fr:PracticeTipsCopy = {
  eyebrow:'Conseils de pratique', title:'Petits pas, jolis sons',
  intro:'Des conseils pour les jeunes cuivres, et pour les adultes à leurs côtés.',
  jump:'Aller à', studentJump:'Pour les élèves', parentJump:'Pour les parents',
  studentHeading:'Pour les élèves', studentNote:'À lire avec un adulte.',
  parentHeading:'Pour les parents', parentNote:'Comment aider, assis à côté de votre enfant.',
  student:[
    {title:'Quelques minutes suffisent',text:'Joue un peu, souvent. Fais une pause quand tu en as besoin.'},
    {title:'Commence par des notes faciles',text:'Joue d’abord les notes que ton professeur t’a montrées.'},
    {title:'Installe-toi confortablement',text:'Dos droit, épaules détendues, instrument tenu doucement.'},
    {title:'Respire doucement',text:'Prends une respiration calme. Ne force pas, ne souffle pas trop fort.'},
    {title:'Écoute, puis joue',text:'Écoute la note, chante-la dans ta tête, puis joue-la.',link:'pitch'},
    {title:'Regarde l’aiguille calmement',text:'Si elle bouge, ce n’est pas grave. Ramène doucement ta note vers le milieu.',link:'pitch'},
    {title:'Va lentement',text:'Lentement, c’est une très bonne façon d’apprendre.'},
    {title:'Amuse-toi',text:'Invente une petite mélodie ou joue à un jeu de sons.',link:'composer'},
  ],
  parent:[
    {title:'Le bon instrument et la bonne clé',text:'Vérifiez que le menu correspond à l’instrument de votre enfant et à la clé utilisée par son professeur.'},
    {title:'Appareil stable, pièce calme',text:'Posez le téléphone ou la tablette sur une table ou un support, loin de la télévision et du bruit.'},
    {title:'Aidez pour le micro',text:'Quand le navigateur demande l’accès au micro, aidez votre enfant à l’autoriser.'},
    {title:'Un volume de référence agréable',text:'Jouez la note de référence à un volume doux, puis arrêtez-la avant que votre enfant ne joue.',link:'pitch'},
    {title:'Encouragez l’effort',text:'Fêtez les petits progrès. Évitez de comparer les scores, les niveaux ou les enfants.',link:'missions'},
    {title:'Laissez votre enfant choisir',text:'Laissez-le choisir ses mélodies dans Compositeur et jouer avec Écho à sa façon.',link:'echo'},
    {title:'Suivez le professeur',text:'Les conseils du professeur passent en premier : notes, tessiture et durée.'},
    {title:'Sans forcer',text:'Ne poussez jamais à jouer plus longtemps, plus aigu ou plus fort. Les missions peuvent attendre.'},
  ],
  safetyTitle:'La sécurité d’abord',
  safetyText:'Si ta bouche, tes lèvres ou ton corps te font mal, ou si la tête te tourne, arrête de jouer et préviens un adulte.',
  modesHeading:'Prêt à jouer ?',
  openLabel:m=>`Ouvrir ${m}`,
  closing:'Chaque petite séance compte.',
};

const de:PracticeTipsCopy = {
  eyebrow:'Übetipps', title:'Kleine Schritte, schöne Töne',
  intro:'Tipps für junge Blechbläser und für die Erwachsenen an ihrer Seite.',
  jump:'Springe zu', studentJump:'Für Kinder', parentJump:'Für Eltern',
  studentHeading:'Für Kinder', studentNote:'Lest das gemeinsam mit einem Erwachsenen.',
  parentHeading:'Für Eltern', parentNote:'So helfen Sie, direkt neben Ihrem Kind.',
  student:[
    {title:'Ein paar Minuten reichen',text:'Spiele kurz, aber oft. Mache eine Pause, wenn du sie brauchst.'},
    {title:'Beginne mit leichten Tönen',text:'Spiele zuerst die Töne, die dir deine Lehrkraft gezeigt hat.'},
    {title:'Sitze oder stehe bequem',text:'Gerader Rücken, lockere Schultern, Instrument sanft halten.'},
    {title:'Atme ruhig',text:'Atme ruhig ein. Nicht drücken, nicht zu fest blasen.'},
    {title:'Höre zuerst, dann spiele',text:'Höre den Ton, singe ihn im Kopf, dann spiele ihn.',link:'pitch'},
    {title:'Schaue ruhig auf die Nadel',text:'Wenn sie wackelt, ist das in Ordnung. Bringe deinen Ton sanft zur Mitte.',link:'pitch'},
    {title:'Übe langsam',text:'Langsam ist ein toller Weg zu lernen.'},
    {title:'Habe Spaß',text:'Erfinde eine kleine Melodie oder spiele ein Klangspiel.',link:'composer'},
  ],
  parent:[
    {title:'Richtiges Instrument und Schlüssel',text:'Prüfen Sie, ob das Menü zum Instrument Ihres Kindes und zum Schlüssel der Lehrkraft passt.'},
    {title:'Stabiles Gerät, ruhiger Raum',text:'Stellen Sie Handy oder Tablet auf einen Tisch oder Ständer, fern von Fernseher und Lärm.'},
    {title:'Hilfe beim Mikrofon',text:'Wenn der Browser nach dem Mikrofon fragt, helfen Sie Ihrem Kind, es zu erlauben.'},
    {title:'Angenehme Lautstärke',text:'Spielen Sie den Referenzton leise ab und stoppen Sie ihn, bevor Ihr Kind nachspielt.',link:'pitch'},
    {title:'Loben Sie die Mühe',text:'Feiern Sie kleine Fortschritte. Vergleichen Sie keine Punkte, Stufen oder Kinder.',link:'missions'},
    {title:'Lassen Sie Ihr Kind wählen',text:'Ihr Kind darf im Komponisten Melodien wählen und mit Echo frei spielen.',link:'echo'},
    {title:'Folgen Sie der Lehrkraft',text:'Der Rat der Lehrkraft geht vor: Töne, Tonumfang und Übedauer.'},
    {title:'Kein Zwang',text:'Drängen Sie nie zu längerem, höherem oder lauterem Spielen. Missionen können warten.'},
  ],
  safetyTitle:'Sicherheit zuerst',
  safetyText:'Wenn dir Mund, Lippen oder Körper wehtun oder dir schwindlig ist, höre auf zu spielen und sage es einem Erwachsenen.',
  modesHeading:'Bereit zum Spielen?',
  openLabel:m=>`${m} öffnen`,
  closing:'Jede kurze Übung zählt.',
};

const lb:PracticeTipsCopy = {
  eyebrow:'Übungstipps', title:'Kleng Schrëtt, schéin Téin',
  intro:'Tipps fir jonk Bliéser, an fir déi Erwuessen niewent hinnen.',
  jump:'Spréng op', studentJump:'Fir Kanner', parentJump:'Fir Elteren',
  studentHeading:'Fir Kanner', studentNote:'Liest dat zesumme mat engem Erwuessenen.',
  parentHeading:'Fir Elteren', parentNote:'Wéi Dir hëllefe kënnt, direkt niewent Ärem Kand.',
  student:[
    {title:'E puer Minutte ginn duer',text:'Spill kuerz, mee dacks. Maach eng Paus, wann s du se brauchs.'},
    {title:'Fänk mat einfachen Téin un',text:'Spill fir d’éischt d’Téin, déi däin Enseignant dir gewisen huet.'},
    {title:'Sëtz oder stéi bequem',text:'Riichte Réck, locker Schëlleren, d’Instrument sanft halen.'},
    {title:'Ootme roueg',text:'Ootme roueg an. Net drécken, net ze fest blosen.'},
    {title:'Lauschter fir d’éischt, dann spill',text:'Lauschter den Toun, sang en am Kapp, dann spill en.',link:'pitch'},
    {title:'Kuck roueg op d’Nol',text:'Wann se wackelt, ass dat an der Rei. Bréng däin Toun sanft an d’Mëtt.',link:'pitch'},
    {title:'Lues spillen',text:'Lues ass e super Wee fir ze léieren.'},
    {title:'Vill Spaass',text:'Erfann eng kleng Melodie oder spill en Tounspill.',link:'composer'},
  ],
  parent:[
    {title:'Richtegt Instrument a Schlëssel',text:'Kuckt, ob de Menü zum Instrument vun Ärem Kand passt, z. B. Trombone, an zum Schlëssel vum Enseignant.'},
    {title:'Stabilen Apparat, rouege Raum',text:'Stellt den Handy oder den Tablet op en Dësch oder e Stänner, wäit vum Fernseh a Kaméidi.'},
    {title:'Hëllef beim Mikro',text:'Wann de Browser nom Mikro freet, hëlleft Ärem Kand, en z’erlaben.'},
    {title:'Agreabel Lautstäerkt',text:'Spillt de Referenztoun lues of a stoppt en, ier Äert Kand nospillt.',link:'pitch'},
    {title:'Luewt d’Méi',text:'Feiert kleng Fortschrëtter. Vergläicht keng Punkten, Niveauen oder Kanner.',link:'missions'},
    {title:'Loosst Äert Kand wielen',text:'Äert Kand dierf am Komponist Melodië wielen a mat Echo fräi spillen.',link:'echo'},
    {title:'Follegt dem Enseignant',text:'De Rot vum Enseignant geet vir: Téin, Tounëmfang an Übungszäit.'},
    {title:'Keen Zwang',text:'Dréckt ni op méi laang, méi héich oder méi haart Spillen. Missioune kënne waarden.'},
  ],
  safetyTitle:'Sécherheet fir d’éischt',
  safetyText:'Wann dir Mond, Lëppen oder Kierper wéi deet oder dir schwindeleg ass, hal op ze spillen a so et engem Erwuessenen.',
  modesHeading:'Prett fir ze spillen?',
  openLabel:m=>`${m} opmaachen`,
  closing:'All kuerz Übung zielt.',
};

const COPY:Record<LanguageCode,PracticeTipsCopy> = {en,fr,de,lb};
export function practiceTipsCopy(language:LanguageCode):PracticeTipsCopy { return COPY[language] ?? en; }
