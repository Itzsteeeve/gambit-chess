import type { Color } from 'chess.js'

/**
 * Opening courses for the opening trainer. Each course is one repertoire:
 * the learner's side always answers a given position with the same move,
 * across all chapters (the test checks this), so the drill is unambiguous.
 *
 * Chapter lines are SAN with optional comments in braces after a move, as in
 * PGN: `e4 {Comment on e4.} e5 Nf3`. Comments explain the move they follow.
 */

export interface OpeningChapter {
  id: string
  name: string
  /** One sentence on what this line is about. */
  summary: string
  line: string
}

export interface OpeningCourse {
  id: string
  name: string
  /** Side the learner plays. */
  side: Color
  /** Short label for cards, e.g. "1.e4 e5 2.Nf3 Nc6 3.Bc4". */
  moves: string
  summary: string
  /** Plans and ideas worth knowing before the moves. */
  ideas: string[]
  chapters: OpeningChapter[]
}

const ITALIAN: OpeningCourse = {
  id: 'italian',
  name: 'Italská hra',
  side: 'w',
  moves: '1.e4 e5 2.Nf3 Nc6 3.Bc4',
  summary:
    'Klasika pro bílého: rychlý vývin, střelec míří na slabé pole f7 a pomalá stavba s c3 a d3 připravuje d4 nebo útok na královském křídle.',
  ideas: [
    'Střelec na c4 tlačí na f7, které hájí jen černý král.',
    'Pěšci c3 a d3 drží střed pevně, d4 přijde až ve chvíli, kdy je dobře připravené.',
    'Typický manévr jezdce b1–d2–f1–g3 přivede figuru na královské křídlo k útoku.',
    'Tahem h3 bílý bere černému střelci pole g4 a vazbu jezdce na f3.',
    'Střelec často ustupuje na b3 nebo c2, aby nemohl být vyměněn jezdcem z a5.',
  ],
  chapters: [
    {
      id: 'pianissimo',
      name: 'Giuoco Pianissimo',
      summary: 'Hlavní moderní stavba: c3, d3, rošáda, Ve1 a manévr jezdce na g3.',
      line: `e4 {Pěšec obsazuje střed a otevírá cestu dámě a střelci.} e5
        Nf3 {Jezdec se vyvíjí a hned útočí na pěšce e5.} Nc6 {Černý pěšce kryje.}
        Bc4 {Italská hra. Střelec míří na f7, nejslabší pole černého.} Bc5
        c3 {Příprava d4 a místo pro střelce na c2. Pěšec zároveň bere pole d4 černému jezdci.} Nf6
        d3 {Pomalé, ale pevné. Pěšec e4 je krytý a bílý nespěchá.} d6
        O-O {Král do bezpečí, věž se blíží ke středu.} O-O
        Re1 {Věž podpoří pěšce e4 a později postup d4.} a6 {Černý chystá b5 proti střelci.}
        Bb3 {Střelec ustupuje předem, aby nemusel couvat pod tlakem.} Ba7
        h3 {Bere černému pole g4 pro střelce i jezdce.} h6
        Nbd2 {Začátek manévru: jezdec půjde přes f1 na g3.} Re8
        Nf1 {Pole f1 se po rošádě a tahu věže uvolnilo.} Be6
        Ng3 {Jezdec míří na f5 a podporuje útok na královském křídle.}`,
    },
    {
      id: 'pianissimo-d5',
      name: 'Černý hraje rychle ...d5',
      summary: 'Když černý otevře střed tahem d5, bílý rychle zahraje rošádu a tlačí na e5.',
      line: `e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d5 {Černý chce aktivně otevřít střed.}
        exd5 {Bílý bere a jezdec musí na d5 vzít zpět.} Nxd5
        O-O {Nejdřív bezpečí krále, střelec na c4 už teď tlačí na jezdce d5.} O-O
        Re1 {Věž napadá pěšce e5, kterého černý musí hlídat.} Bg4 {Vazba jezdce na f3.}
        h3 {Bílý se ptá střelce, co chce dělat.} Bh5
        Nbd2 {Jezdec se vyvíjí a může přijít na e4. Bílý má pohodlnou hru proti pěšci e5.}`,
    },
    {
      id: 'two-knights',
      name: 'Hra dvou jezdců: 4.d3',
      summary: 'Proti 3...Nf6 bílý pěšce e4 jen pevně kryje a hraje stejné plány jako ve Pianissimu.',
      line: `e4 e5 Nf3 Nc6 Bc4 Nf6 {Hra dvou jezdců. Černý napadá pěšce e4.}
        d3 {Nejjednodušší obrana e4. Ostré 4.Ng5 vede do složité teorie.} Be7
        O-O O-O
        Re1 {Opět podpora e4 a příprava d4.} d6
        c3 {Bílý vytváří místo pro ústup střelce na c2.} Na5 {Černý chce vyměnit střelce c4.}
        Bb5 {Střelec uhýbá a ještě zdržuje pěšce a6 a b5.} a6
        Ba4 b5
        Bc2 {Střelec je v bezpečí a dál míří na královské křídlo.} c5
        Nbd2 {Známý manévr na f1 a g3.} Nc6
        Nf1 Re8
        Ng3 {Struktura připomíná španělskou hru. Bílý může hrát h3, d4 nebo Nf5.}`,
    },
    {
      id: 'hungarian',
      name: 'Maďarská obrana 3...Be7',
      summary: 'Proti pasivnímu Be7 bílý hned otevře střed a získá volnější hru.',
      line: `e4 e5 Nf3 Nc6 Bc4 Be7 {Maďarská obrana, pevná, ale pasivní.}
        d4 {Proti pasivnímu střelci se vyplatí hned otevřít střed.} exd4
        Nxd4 {Jezdec stojí centrálně a bílý má víc prostoru.} Nf6
        Nc3 {Jezdec kryje pěšce e4.} O-O
        O-O Re8
        Re1 {Bílý má pohodlnou převahu v prostoru a jasný vývin.}`,
    },
    {
      id: 'blackburne',
      name: 'Past: 3...Nd4',
      summary: 'Blackburnův–Schillingův gambit. Lákavé 4.Nxe5? prohrává, správně je jednoduché 4.Nxd4.',
      line: `e4 e5 Nf3 Nc6 Bc4 Nd4 {Past! Pěšec e5 vypadá zadarmo, ale po 4.Nxe5? Qg5 černý útočí na g2 a jezdce zároveň, a po 5.Nxf7? Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3 je mat.}
        Nxd4 {Klidně vyměnit. Bílý nic neriskuje.} exd4
        O-O {Rošáda a pak c3 proti pěšci d4. Bílý je lépe vyvinutý.} Bc5
        c3 {Pěšec d4 je pod útokem a bílý otevře střed ve svůj prospěch.}`,
    },
  ],
}

const LONDON: OpeningCourse = {
  id: 'london',
  name: 'Londýnský systém',
  side: 'w',
  moves: '1.d4 d5 2.Bf4',
  summary:
    'Systém, který bílý hraje skoro proti všemu: střelec na f4, pyramida pěšců c3–d4–e3 a pevná pozice s jasnými plány.',
  ideas: [
    'Střelec jde na f4 dřív, než ho zavře pěšec e3.',
    'Pyramida pěšců c3, d4 a e3 je těžko napadnutelná a dává bílému klid.',
    'Jezdec na e5 podpořený pěšcem f4 je typický útočný plán.',
    'Proti tlaku dámy na b2 (Qb6) bílý odpovídá Qb3 nebo Qc1, ne zbytečným oslabením.',
    'Tah h3 dává střelci ústup na h2, kde ho nejde vyměnit jezdcem.',
  ],
  chapters: [
    {
      id: 'main',
      name: 'Hlavní stavba proti 1...d5',
      summary: 'Celá pyramida, výměna střelce na g3 a útočný plán s Ne5 a f4.',
      line: `d4 {Dámský pěšec obsazuje střed.} d5
        Bf4 {Londýnský systém. Střelec vyjde ven ještě před tahem e3.} Nf6
        e3 {Pevný střed a cesta pro druhého střelce.} e6
        Nf3 c5 {Černý napadá střed.}
        c3 {Pyramida pěšců je hotová. Pěšec d4 je pevně krytý.} Nc6
        Nbd2 {Jezdec jde na d2, aby nezavíral pěšce c3 a mohl kontrolovat e4.} Bd6
        Bg3 {Bílý se výměně nebrání: na g3 střelec dál hlídá e5 a po Bxg3 hxg3 se otevře sloupec h.} O-O
        Bd3 {Střelec míří na h7 ke králi.} b6
        Ne5 {Jezdec v centru. Plán je f4, Qf3 a útok na krále.} Bb7
        f4 {Zpevnění jezdce na e5. Bílý chystá útok na královském křídle.}`,
    },
    {
      id: 'qb6',
      name: 'Rychlé ...c5 a ...Qb6',
      summary: 'Černý tlačí na b2. Bílý hraje Qb3 a po ...c4 couvá dámou na c1.',
      line: `d4 d5 Bf4 c5 {Nejostřejší odpověď. Černý napadá střed hned.}
        e3 {Klidně. Pěšec d4 je krytý a střelec f4 už stojí venku.} Nc6
        c3 {Pyramida a pokrytí pole b4.} Qb6 {Útok na pěšce b2.}
        Qb3 {Bílý nabízí výměnu dam. Po výměně by měl lepší strukturu.} c4 {Černý výměnu nechce a odhání dámu.}
        Qc2 Bf5 {Střelec dámu napadá znovu.}
        Qc1 {Dáma na c1 vypadá pasivně, ale kryje b2 a bílý chystá b3 proti pěšci c4.} e6
        Nf3 {Bílý dokončí vývin a pak Nbd2, Be2 a b3.}`,
    },
    {
      id: 'kid',
      name: 'Proti 1...Nf6 a ...g6',
      summary: 'Proti stavbě královské indické bílý drží pyramidu a hraje h3, aby měl střelec ústup.',
      line: `d4 Nf6 {Indická obrana. Bílý hraje stejný systém.}
        Bf4 g6 {Černý chystá fianchetto střelce na g7.}
        e3 Bg7
        Nf3 O-O
        Be2 {Skromně, ale pevně. Král půjde rychle do bezpečí.} d6
        h3 {Střelec f4 má ústup na h2 a černý jezdec nemůže na g4 ani h5.} c5
        c3 {Pyramida drží. Bílý zahraje O-O a Nbd2 a nechá černého, ať se snaží něco otevřít.}`,
    },
    {
      id: 'symmetric',
      name: 'Symetrie 3...Bf5',
      summary: 'Když černý vyvede střelce jako bílý, tah c4 a výměna dam dávají bílému trvalý tlak.',
      line: `d4 d5 Bf4 Nf6 e3 Bf5 {Černý kopíruje bílého.}
        c4 {Proti symetrii je správné hned tlačit na d5.} c6
        Nc3 e6
        Qb3 {Dáma napadá b7, které černý střelec opustil.} Qb6
        c5 {Pěšec vyhání dámu a bílý získá prostor na dámském křídle.} Qxb3
        axb3 {Bílý bere k sobě. Sloupec a je otevřený a plán je b4 a b5 proti černému dámskému křídlu.}`,
    },
  ],
}

const VIENNA: OpeningCourse = {
  id: 'vienna',
  name: 'Vídeňský gambit',
  side: 'w',
  moves: '1.e4 e5 2.Nc3 Nf6 3.f4',
  summary:
    'Agresivní odpověď na 1...e5: jezdec na c3 kryje e4 a tah f4 otevírá sloupec f a vyhání černého jezdce. Hra je ostrá a pro soupeře nepříjemná.',
  ideas: [
    'Tah f4 útočí na e5. Po výměně se otevře sloupec f pro věž po rošádě.',
    'Pěšec na e5 vyhání jezdce z f6 a bere černému dobrá pole.',
    'Bílý staví silný střed d4 a e5 a rychle vyvíjí figury.',
    'Když černý brání pěšce na f4, bílý ho většinou získá zpět střelcem z c1.',
  ],
  chapters: [
    {
      id: 'd5',
      name: 'Hlavní linie 3...d5',
      summary: 'Nejlepší odpověď černého. Bílý postoupí na e5 a staví centrum.',
      line: `e4 e5 Nc3 {Vídeňská hra. Jezdec kryje e4 a připravuje f4.} Nf6
        f4 {Vídeňský gambit. Útok na e5 a otevření sloupce f.} d5 {Nejlepší reakce, černý protiútočí ve středu.}
        fxe5 {Bílý bere a pěšec vyhání jezdce z f6.} Nxe4
        Nf3 {Jezdec kryje e5 a vyvíjí se.} Be7
        d4 {Silný střed. Pěšec e5 je teď pevně krytý.} O-O
        Bd3 {Napadá jezdce na e4 a míří na krále.} f5
        exf6 {Braní mimochodem. Otevírá se sloupec f.} Bxf6
        O-O {Bílý má lepší střed a rychlý vývin.}`,
    },
    {
      id: 'exf4',
      name: 'Přijatý gambit 3...exf4',
      summary: 'Černý bere pěšce, bílý postoupí na e5 a pěšce f4 si vezme zpět.',
      line: `e4 e5 Nc3 Nf6 f4 exf4 {Černý gambit přijímá.}
        e5 {Jezdec na f6 musí uhnout a nemá dobré pole.} Ng8 {Jezdec se vrací domů.}
        Nf3 {Vývin a kontrola e5.} d6
        d4 {Bílý staví velký střed.} dxe5
        Qe2 {Dáma brání pěšce e5 vzít zpět a napadá ho podruhé.} Be7
        Qxe5 {Pěšec zpět. Dáma stojí aktivně.} Nf6
        Bxf4 {Bílý vrátil i druhého pěšce a má náskok ve vývinu.} O-O
        O-O-O {Velká rošáda a otevřený sloupec d. Bílý stojí aktivněji.}`,
    },
    {
      id: 'nc6-trap',
      name: 'Chyba 3...Nc6?',
      summary: 'Pasivní obrana pěšce e5 nefunguje: bílý vyžene oba jezdce a ovládne střed.',
      line: `e4 e5 Nc3 Nf6 f4 Nc6 {Vypadá přirozeně, ale je to chyba.}
        fxe5 {Bílý bere.} Nxe5
        d4 {Pěšec napadá jezdce na e5.} Ng6
        e5 {A teď i druhého jezdce. Oba černí jezdci jsou odehnaní.} Ng8
        Nf3 {Bílý má obrovský střed a jednoduchou hru: Bc4, O-O a útok po sloupci f.}`,
    },
    {
      id: 'nc6',
      name: 'Proti 2...Nc6',
      summary: 'Když černý nehraje Nf6, bílý vyvede střelce a gambit zahraje až po přípravě.',
      line: `e4 e5 Nc3 Nc6 {Černý zatím nehraje Nf6.}
        Bc4 {Střelec míří na f7. Gambit f4 přijde později.} Nf6
        d3 {Pevné krytí e4 a cesta pro střelce c1.} Bc5
        f4 {Teď je gambit připravený. Pěšec e4 je krytý a f4 tlačí na e5.} d6
        Nf3 {Bílý má aktivní figury a plán f5 nebo fxe5 s otevřeným sloupcem f.}`,
    },
  ],
}

const CARO_KANN: OpeningCourse = {
  id: 'caro-kann',
  name: 'Caro-Kann',
  side: 'b',
  moves: '1.e4 c6 2.d4 d5',
  summary:
    'Solidní obrana černého proti 1.e4. Pěšec c6 podpoří d5, černý vyvede střelce z c8 ven ještě před e6 a dostane pevnou, zdravou pozici.',
  ideas: [
    'Pěšec c6 připravuje d5, takže černý napadá střed bez oslabení.',
    'Světlopolný střelec jde ven na f5 nebo g4 ještě před tahem e6. V tom je rozdíl oproti francouzské obraně.',
    'Struktura pěšců je zdravá a v koncovce bývá černý často lépe.',
    'Proti postupu e5 černý útočí na střed tahem c5.',
  ],
  chapters: [
    {
      id: 'classical',
      name: 'Klasická varianta 3.Nc3',
      summary: 'Střelec na f5 a g6, výměna na d3 a pevná stavba s velkou rošádou bílého.',
      line: `e4 c6 {Caro-Kann. Pěšec připravuje d5.}
        d4 d5 {Černý napadá pěšce e4.}
        Nc3 dxe4 {Černý bere, protože bránit d5 nemusí.}
        Nxe4 Bf5 {Klasická varianta. Střelec vyjde ven a napadá jezdce.}
        Ng3 Bg6 {Střelec ustupuje a zůstává na dobré diagonále.}
        h4 {Bílý hrozí h5 a chycení střelce.} h6 {Střelci se tím uvolní pole h7.}
        Nf3 Nd7 {Jezdec hlídá e5, aby ho bílý nemohl obsadit.}
        h5 Bh7 {Střelec ustoupí na h7, kde je v bezpečí.}
        Bd3 Bxd3 {Výměna nejaktivnějšího bílého střelce.}
        Qxd3 e6 {Pevná pěšcová stavba. Druhý střelec se může vyvinout.}
        Bd2 Ngf6
        O-O-O Be7 {Černý dokončí vývin, zahraje rošádu a pak c5 nebo Qc7. Pozice je pevná.}`,
    },
    {
      id: 'nd2',
      name: 'Přechod 3.Nd2',
      summary: 'Po 3.Nd2 černý hraje stejně a dostane se do klasické varianty.',
      line: `e4 c6 d4 d5 Nd2 {Jezdec jde na d2 místo c3.} dxe4
        Nxe4 Bf5 {Stejné tahy jako po 3.Nc3.}
        Ng3 Bg6 {Pozice je přesně stejná jako v klasické variantě.}`,
    },
    {
      id: 'advance',
      name: 'Zavřená varianta 3.e5',
      summary: 'Bílý zavře střed. Černý vyvede střelce na f5 a útočí na d4 tahem c5.',
      line: `e4 c6 d4 d5 e5 {Bílý zabírá prostor a zavírá střed.}
        Bf5 {Střelec vyjde ven před e6. To je hlavní výhoda Caro-Kann.}
        Nf3 e6 {Teď už je střelec venku, takže e6 nic nezavírá.}
        Be2 c5 {Černý napadá základnu pěšcového řetězce na d4.}
        O-O Nc6 {Další tlak na d4.}
        c3 cxd4 {Černý otevře sloupec c.}
        cxd4 Nge7 {Jezdec jde přes e7 na f5 nebo c8–b6 a tlačí na d4. Černý má jasný plán.}`,
    },
    {
      id: 'exchange',
      name: 'Výměnná varianta 3.exd5',
      summary: 'Symetrická struktura. Černý vyvede střelce na g4 a kryje b7 dámou.',
      line: `e4 c6 d4 d5 exd5 cxd5 {Struktura je symetrická a otevřená.}
        Bd3 Nc6 {Tlak na d4.}
        c3 Nf6
        Bf4 Bg4 {Střelec vyjde aktivně ven a napadá dámu na d1.}
        Qb3 {Bílý útočí na b7 a d5.} Qd7 {Dáma kryje b7 a černý zůstává pevný.}
        Nd2 e6 {Pevný střed. Černý chystá Bd6 a rošádu, často hraje i minoritní útok b5–b4.}`,
    },
    {
      id: 'panov',
      name: 'Panovův útok 4.c4',
      summary: 'Ostrá varianta s izolovaným pěšcem bílého na d4. Černý blokuje pole d5.',
      line: `e4 c6 d4 d5 exd5 cxd5 c4 {Panovův útok. Bílý hraje aktivně.} Nf6
        Nc3 e6 {Černý kryje d5 a otevírá cestu střelci f8.}
        Nf3 Be7 {Skromné, ale pevné. Král půjde brzy do bezpečí.}
        cxd5 Nxd5 {Jezdec obsazuje pole d5 před izolovaným pěšcem bílého.}
        Bd3 Nc6 {Další figura tlačí na d4.}
        O-O O-O {Černý je vyvinutý a král je v bezpečí.}
        Re1 Bf6 {Střelec tlačí na d4. Plán černého: blokovat d5, vyměnit figury a hrát proti slabému pěšci.}`,
    },
    {
      id: 'two-knights',
      name: 'Dva jezdci 2.Nc3',
      summary: 'Když bílý hraje jezdce místo d4, černý vymění střelce na f3 a postaví pevný střed.',
      line: `e4 c6 Nc3 d5 Nf3 {Hra dvou jezdců.} Bg4 {Vazba jezdce.}
        h3 Bxf3 {Černý dá dvojici střelců za pevnou pozici.}
        Qxf3 e6 {Pěšec kryje d5 a otevírá střelce.}
        d3 Nf6
        Bd2 Nbd7 {Černý vyvede Bc5 nebo Be7, zahraje rošádu a stojí bez slabin.}`,
    },
  ],
}

export const OPENING_COURSES: readonly OpeningCourse[] = [ITALIAN, LONDON, VIENNA, CARO_KANN]

export interface OpeningStep {
  san: string
  note: string | null
}

/** Splits a chapter line into moves and the comments after them. */
export function parseLine(line: string): OpeningStep[] {
  const steps: OpeningStep[] = []
  const pattern = /\{([^}]*)\}|(\S+)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(line))) {
    if (match[1] !== undefined) {
      const last = steps[steps.length - 1]
      if (!last) throw new Error('Komentář před prvním tahem.')
      last.note = match[1].replace(/\s+/g, ' ').trim()
    } else {
      steps.push({ san: match[2], note: null })
    }
  }
  return steps
}

export function chapterKey(course: OpeningCourse, chapter: OpeningChapter): string {
  return `${course.id}/${chapter.id}`
}
