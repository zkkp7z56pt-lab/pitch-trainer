import type {LanguageCode} from './locales';
import type {MissionGoal,MissionId} from './reward-model';

type LevelCopy={
  level:(n:number)=>string;
  completed:(n:number)=>string;
  total:(n:number)=>string;
  variety:(n:number)=>string;
  units:{seconds:string;holds:string;notes:string;plays:string;echoes:string;rhythm:string};
  titles:Record<MissionId,string>;
  goals:Record<MissionId,(g:MissionGoal)=>string>;
  hints:{pitch:string;notes:string;composer:string;echo:string;rhythm:string};
};
const en:LevelCopy={
  level:n=>`Mission level ${n}`,completed:n=>`${n} ${n===1?'level':'levels'} completed`,total:n=>`${n} mission ${n===1?'level':'levels'} completed`,
  variety:n=>`${n} / 3 different notes`,
   units:{seconds:'seconds',holds:'steady notes',notes:'in-tune notes',plays:'full playbacks',echoes:'correct melodies',rhythm:'rhythm flights'},
   titles:{'first-sound':'Sound explorer','steady-tone':'Steady note','three-notes':'Note explorer','first-melody':'Melody builder','two-bars':'Bar builder','first-echo':'Echo explorer','three-echoes':'Echo practice','one-minute':'Music time','rhythm-rocket':'Rhythm Rocket'},
  goals:{
    'first-sound':g=>`Play for ${g.target} seconds in total with the microphone on.`,
    'steady-tone':g=>`Play ${g.target} steady ${g.target===1?'note':'notes'}. Hold each one in tune for ${g.holdSeconds} seconds.`,
    'three-notes':g=>`Play ${g.target} in-tune notes, each for at least 1 second. Use at least 3 different notes.`,
    'first-melody':g=>`Make a melody with at least ${g.minNotes} note blocks and play it through ${g.target} times.`,
    'two-bars':g=>`Write notes in at least ${g.minBars} bars and play the melody through ${g.target} times.`,
    'first-echo':g=>`Correctly repeat ${g.target} ${g.target===1?'melody':'melodies'} with at least ${g.minNotes} notes each.`,
    'three-echoes':g=>`Correctly repeat ${g.target} Echo melodies with at least 2 notes each.`,
     'one-minute':g=>`Build up ${g.target} seconds of playing with the microphone on.`,
     'rhythm-rocket':g=>`Complete ${g.target} rhythm flights of at least ${g.minNotes} beats with a score of 60% or better.`,
  },
   hints:{pitch:'Take a breath between notes. Your progress adds up across practice sessions.',notes:'Pause briefly between notes. You may repeat notes, but include 3 different ones in every level.',composer:'Listen until the end. Shorter melodies do not count toward this level.',echo:'Use “Next round” for longer melodies. Use “Try again” to repeat a round. Shorter melodies do not count.',rhythm:'Play the note steps or tap them. Keep quiet during rests.'},
};
const fr:LevelCopy={
  level:n=>`Niveau de mission ${n}`,completed:n=>`${n} ${n===1?'niveau réussi':'niveaux réussis'}`,total:n=>`${n} ${n===1?'niveau de mission réussi':'niveaux de mission réussis'}`,
  variety:n=>`${n} / 3 notes différentes`,
   units:{seconds:'secondes',holds:'notes stables',notes:'notes justes',plays:'lectures complètes',echoes:'mélodies réussies',rhythm:'vols rythmiques'},
   titles:{'first-sound':'Explorateur de sons','steady-tone':'Note stable','three-notes':'Explorateur de notes','first-melody':'Créateur de mélodies','two-bars':'Créateur de mesures','first-echo':'Explorateur d’échos','three-echoes':'Pratique des échos','one-minute':'Temps de musique','rhythm-rocket':'Fusée rythmique'},
  goals:{
    'first-sound':g=>`Joue pendant ${g.target} secondes au total avec le micro allumé.`,
    'steady-tone':g=>`Joue ${g.target} ${g.target===1?'note stable':'notes stables'}. Tiens chaque note juste pendant ${g.holdSeconds} secondes.`,
    'three-notes':g=>`Joue ${g.target} notes justes, chacune pendant au moins 1 seconde. Utilise au moins 3 notes différentes.`,
    'first-melody':g=>`Crée une mélodie avec au moins ${g.minNotes} blocs de notes et écoute-la en entier ${g.target} fois.`,
    'two-bars':g=>`Écris des notes dans au moins ${g.minBars} mesures et écoute la mélodie en entier ${g.target} fois.`,
    'first-echo':g=>`Rejoue correctement ${g.target} ${g.target===1?'mélodie':'mélodies'} d’au moins ${g.minNotes} notes chacune.`,
    'three-echoes':g=>`Rejoue correctement ${g.target} mélodies Écho d’au moins 2 notes chacune.`,
     'one-minute':g=>`Cumule ${g.target} secondes de jeu avec le micro allumé.`,
     'rhythm-rocket':g=>`Termine ${g.target} vols rythmiques d’au moins ${g.minNotes} temps avec un score de 60 % ou plus.`,
  },
   hints:{pitch:'Respire entre les notes. Ta progression s’additionne entre les séances.',notes:'Fais une petite pause entre les notes. Tu peux les répéter, mais utilise 3 notes différentes à chaque niveau.',composer:'Écoute jusqu’à la fin. Les mélodies plus courtes ne comptent pas pour ce niveau.',echo:'Utilise le tour suivant pour des mélodies plus longues. Réessaie pour répéter un tour. Les mélodies plus courtes ne comptent pas.',rhythm:'Joue les notes ou tape en rythme. Reste silencieux pendant les silences.'},
};
const de:LevelCopy={
  level:n=>`Missionslevel ${n}`,completed:n=>`${n} Level abgeschlossen`,total:n=>`${n} Missionslevel abgeschlossen`,
  variety:n=>`${n} / 3 verschiedene Töne`,
   units:{seconds:'Sekunden',holds:'ruhige Töne',notes:'saubere Töne',plays:'vollständige Wiedergaben',echoes:'richtige Melodien',rhythm:'Rhythmusflüge'},
   titles:{'first-sound':'Klangentdecker','steady-tone':'Ruhiger Ton','three-notes':'Tonentdecker','first-melody':'Melodiebauer','two-bars':'Taktbauer','first-echo':'Echoentdecker','three-echoes':'Echo-Übung','one-minute':'Musikzeit','rhythm-rocket':'Rhythmus-Rakete'},
  goals:{
    'first-sound':g=>`Spiele insgesamt ${g.target} Sekunden mit eingeschaltetem Mikrofon.`,
    'steady-tone':g=>`Spiele ${g.target} ${g.target===1?'ruhigen Ton':'ruhige Töne'}. Halte jeden ${g.holdSeconds} Sekunden lang sauber.`,
    'three-notes':g=>`Spiele ${g.target} saubere Töne, jeden mindestens 1 Sekunde lang. Verwende mindestens 3 verschiedene Töne.`,
    'first-melody':g=>`Baue eine Melodie mit mindestens ${g.minNotes} Notenblöcken und höre sie ${g.target}-mal vollständig an.`,
    'two-bars':g=>`Schreibe Noten in mindestens ${g.minBars} Takte und höre die Melodie ${g.target}-mal vollständig an.`,
    'first-echo':g=>`Spiele ${g.target} ${g.target===1?'Melodie':'Melodien'} mit jeweils mindestens ${g.minNotes} Tönen richtig nach.`,
    'three-echoes':g=>`Spiele ${g.target} Echo-Melodien mit jeweils mindestens 2 Tönen richtig nach.`,
     'one-minute':g=>`Sammle ${g.target} Sekunden Spielzeit mit eingeschaltetem Mikrofon.`,
     'rhythm-rocket':g=>`Schließe ${g.target} Rhythmusflüge mit mindestens ${g.minNotes} Taktschlägen und mindestens 60 % ab.`,
  },
   hints:{pitch:'Hole zwischen den Tönen Luft. Dein Fortschritt zählt über mehrere Übungseinheiten zusammen.',notes:'Mache zwischen den Tönen eine kurze Pause. Du darfst sie wiederholen, brauchst aber in jedem Level 3 verschiedene Töne.',composer:'Höre bis zum Ende zu. Kürzere Melodien zählen für dieses Level nicht.',echo:'Wähle die nächste Runde für längere Melodien und „Noch einmal“ zum Wiederholen. Kürzere Melodien zählen nicht.',rhythm:'Spiele die Noten oder tippe im Rhythmus. Bleibe während der Pausen leise.'},
};
const lb:LevelCopy={
  level:n=>`Missiounsniveau ${n}`,completed:n=>`${n} ${n===1?'Niveau':'Niveaue'} gepackt`,total:n=>`${n} ${n===1?'Missiounsniveau':'Missiounsniveaue'} gepackt`,
  variety:n=>`${n} / 3 verschidden Téin`,
   units:{seconds:'Sekonnen',holds:'roueg Téin',notes:'richteg Téin',plays:'ganz Ofspillungen',echoes:'richteg Melodien',rhythm:'Rhythmusflich'},
   titles:{'first-sound':'Tounentdecker','steady-tone':'Rouegen Toun','three-notes':'Noutenentdecker','first-melody':'Melodiebauer','two-bars':'Taktbauer','first-echo':'Echoentdecker','three-echoes':'Echo-Übung','one-minute':'Musekszäit','rhythm-rocket':'Rhythmus-Rakéit'},
  goals:{
    'first-sound':g=>`Spill am Ganzen ${g.target} Sekonne mat ageschaltem Mikro.`,
    'steady-tone':g=>`Spill ${g.target} ${g.target===1?'rouegen Toun':'roueg Téin'}. Hal all Toun ${g.holdSeconds} Sekonne laang richteg.`,
    'three-notes':g=>`Spill ${g.target} richteg Téin, all Toun op d’mannst 1 Sekonn laang. Benotz op d’mannst 3 verschidden Téin.`,
    'first-melody':g=>`Bau eng Melodie mat op d’mannst ${g.minNotes} Nouten a lauschter se ${g.target}-mol ganz.`,
    'two-bars':g=>`Schreif Nouten an op d’mannst ${g.minBars} Täkt a lauschter d’Melodie ${g.target}-mol ganz.`,
    'first-echo':g=>`Spill ${g.target} ${g.target===1?'Melodie':'Melodien'} mat jee op d’mannst ${g.minNotes} Noute richteg no.`,
    'three-echoes':g=>`Spill ${g.target} Echo-Melodien mat jee op d’mannst 2 Noute richteg no.`,
     'one-minute':g=>`Sammel ${g.target} Sekonne Spillzäit mat ageschaltem Mikro.`,
     'rhythm-rocket':g=>`Pack ${g.target} Rhythmusflich mat op d’mannst ${g.minNotes} Beats a mindestens 60 %.`,
  },
   hints:{pitch:'Huel tëscht den Téin Loft. Däi Fortschrëtt zielt iwwer méi Übunge zesummen.',notes:'Maach eng kuerz Paus tëscht den Téin. Du däerfs se widderhuelen, mee benotz an all Niveau 3 verschidden Téin.',composer:'Lauschter bis zum Schluss. Méi kuerz Melodien zielen net fir dësen Niveau.',echo:'Wiel déi nächst Ronn fir méi laang Melodien a probéier nach eng Kéier fir eng Ronn ze widderhuelen. Méi kuerz Melodien zielen net.',rhythm:'Spill d’Nouten oder tippen am Rhythmus. Bleif bei de Pausen roueg.'},
};
export function missionLevelCopy(language:LanguageCode){return {en,fr,de,lb}[language]}
export function goalUnit(copy:LevelCopy,id:MissionId){
  if(id==='first-sound'||id==='one-minute')return copy.units.seconds;
  if(id==='steady-tone')return copy.units.holds;
  if(id==='three-notes')return copy.units.notes;
  if(id==='first-melody'||id==='two-bars')return copy.units.plays;
  if(id==='rhythm-rocket')return copy.units.rhythm;
  return copy.units.echoes;
}
