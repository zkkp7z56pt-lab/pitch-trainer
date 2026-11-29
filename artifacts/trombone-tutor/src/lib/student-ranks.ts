import type {LanguageCode} from './locales';

export const STUDENT_RANK_NAMES:Record<LanguageCode,readonly string[]>={
  en:[
    'Little Listener','Sound Explorer','Note Finder','Beat Buddy',
    'Rhythm Ranger','Melody Maker','Steady Star','Echo Explorer',
    'Brass Buddy','Musical Adventurer','Tempo Captain','Tune Builder',
    'Sound Shaper','Rhythm Champion','Melody Magician','Brass Hero',
    'Stage Star','Ensemble Leader','Young Maestro','Harmony Hero',
    'Brass Champion','Concert Captain','Grand Maestro','Music Legend',
  ],
  fr:[
    'Petite oreille','Explorateur de sons','Chasseur de notes','Ami du tempo',
    'Explorateur du rythme','Créateur de mélodies','Étoile des notes tenues','Explorateur d’échos',
    'Ami des cuivres','Aventurier musical','Capitaine du tempo','Bâtisseur de mélodies',
    'Sculpteur de sons','Champion du rythme','Magicien des mélodies','Héros des cuivres',
    'Étoile de la scène','Chef d’ensemble','Jeune maestro','Héros de l’harmonie',
    'Champion des cuivres','Capitaine du concert','Grand maestro','Légende musicale',
  ],
  de:[
    'Kleiner Zuhörer','Klangentdecker','Notenfinder','Taktfreund',
    'Rhythmusentdecker','Melodienmacher','Stern der ruhigen Töne','Echoentdecker',
    'Blechbläserfreund','Musikabenteurer','Tempokapitän','Melodiebauer',
    'Klanggestalter','Rhythmusmeister','Melodienzauberer','Blechbläserheld',
    'Bühnenstar','Ensembleleiter','Junger Maestro','Harmonieheld',
    'Blechbläsermeister','Konzertkapitän','Großer Maestro','Musiklegende',
  ],
  lb:[
    'Klenge Lauschterer','Tounentdecker','Noutefinder','Taktfrënd',
    'Rhythmusentdecker','Melodiemécher','Stär vun de rouegen Téin','Echoentdecker',
    'Blechbléiserfrënd','Museksabenteurer','Tempokapitän','Melodiebauer',
    'Toungestalter','Rhythmusmeeschter','Melodiezauberer','Blechbléiserheld',
    'Bünestär','Ensembleleeder','Jonke Maestro','Harmonieheld',
    'Blechbléisermeeschter','Concertskapitän','Grousse Maestro','Musekslegend',
  ],
};
const encore:Record<LanguageCode,string>={en:'Encore',fr:'Rappel',de:'Zugabe',lb:'Zougab'};

/** Display-only: ranks never change XP, saved progress, or open-ended leveling. */
export function studentRankForLevel(level:number,language:LanguageCode):string{
  const n=Number.isFinite(level)?Math.max(1,Math.floor(level)):1;
  const names=STUDENT_RANK_NAMES[language];
  return n<=names.length?names[n-1]:`${names[names.length-1]} · ${encore[language]} ${n-names.length}`;
}
