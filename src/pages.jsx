import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';
import { amountsCreditFor } from './content.js';
import { ui } from './i18n.js';
import { spinCupcake } from './motion.js';
import {
  CUPCAKE_BITES,
  Checkers as CheckersBase,
  Cupcake as CupcakeBase,
  CupcakeCrumbs,
  DownloadIcon,
} from './ornaments.jsx';
import { isClosing } from './paginate.js';
import { recipeFacts } from './recipeMeta.js';
import { readingCopyFor } from './recipe-reading-i18n.js';
import { useScale } from './useScale.js';
import { primeAudio } from './timer.js';
import { bite as biteSound } from './audio.js';
import { nextTheme, useTheme } from './theme.js';
import { MUFFIN_TIER_COUNT, pickNextIndex, recordMuffinFinish, themeText, tierForFinishes } from './theme-i18n.js';
import { cx, useRecipeText } from './recipeUI.jsx';
import { ContentsLeft, ContentsList } from './Contents.jsx';
import Ingredients from './Ingredients.jsx';
import Method from './Method.jsx';
import PhotoBase from './Photo.jsx';
import MacrosBase from './Macros.jsx';
import CoverRandom from './CoverRandom.jsx';
import { RecipeFav as RecipeFavBase } from './RecipeFav.jsx';
import { ShareButton as ShareButtonBase } from './Share.jsx';

const Checkers = memo(CheckersBase);
const Cupcake = memo(CupcakeBase);
const Photo = memo(PhotoBase);
const Macros = memo(MacrosBase);
const RecipeFav = memo(RecipeFavBase);
const ShareButton = memo(ShareButtonBase);

export { useRecipeText } from './recipeUI.jsx';
export { clearDoneSteps, getDoneSteps, setStepDone, toggleStepDone, useDoneSteps, StepDot, StepTimer, StepBody } from './Method.jsx';

/* ---------- Cover: the title, an ornament, Open ---------- */

const lastGoneByTier = Array(MUFFIN_TIER_COUNT).fill(-1);
const lastReplyByTier = Array(MUFFIN_TIER_COUNT).fill(-1);

export const Cover = memo(function Cover({ lang }) {
  const t = ui[lang];
  const themeCopy = themeText[lang] || themeText.en;
  const [theme, setTheme] = useTheme();
  const [announced, setAnnounced] = useState(null);
  const spinRef = useRef(null);
  const spinAnimRef = useRef(null);
  // Press and hold the cupcake to take a bite; the last bite finishes it,
  // celebrates briefly, then the muffin replies and springs back fresh.
  const [bites, setBites] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [replying, setReplying] = useState(false);
  const [finishTier, setFinishTier] = useState(0);
  const [goneIndex, setGoneIndex] = useState(0);
  const [replyIndex, setReplyIndex] = useState(0);
  const holdRef = useRef(0);
  const respawnRef = useRef(0);
  const replyTimerRef = useRef(0);
  const heldRef = useRef(false);
  const bitesRef = useRef(0);
  const copyRef = useRef(themeCopy);
  copyRef.current = themeCopy;

  useEffect(() => () => {
    spinAnimRef.current?.stop();
    clearTimeout(holdRef.current);
    clearTimeout(respawnRef.current);
    clearTimeout(replyTimerRef.current);
  }, []);

  const titleLines = useMemo(
    () =>
      t.bookTitle.map((line, i) => (
        <span key={i}>
          {line.split(' ').map((word, j) => (
            <Fragment key={j}>
              {j > 0 && ' '}
              <span className="w">{word}</span>
            </Fragment>
          ))}
        </span>
      )),
    [t.bookTitle],
  );

  const cycleTheme = () => {
    if (heldRef.current) {
      heldRef.current = false;
      return;
    }
    if (celebrating) return;
    const next = nextTheme(theme);
    setTheme(next);
    setAnnounced(themeCopy.names[next]);
    spinCupcake(spinRef.current, spinAnimRef);
  };

  const takeBite = () => {
    heldRef.current = true;
    clearTimeout(replyTimerRef.current);
    setReplying(false);
    const current = bitesRef.current;
    if (current >= CUPCAKE_BITES.length) return;
    const n = current + 1;
    bitesRef.current = n;
    setBites(n);
    setFresh(false);
    void biteSound(n - 1);
    if (n >= CUPCAKE_BITES.length) {
      const totalFinishes = recordMuffinFinish();
      const tier = tierForFinishes(totalFinishes);
      const tierPool = copyRef.current.tiers[tier];
      const nextGone = pickNextIndex(tierPool.allGone.length, lastGoneByTier[tier]);
      lastGoneByTier[tier] = nextGone;
      setFinishTier(tier);
      setGoneIndex(nextGone);
      setCelebrating(true);
      setAnnounced(tierPool.allGone[nextGone]);
      clearTimeout(respawnRef.current);
      respawnRef.current = setTimeout(() => {
        const replyPool = copyRef.current.tiers[tier].muffinReply;
        const nextReply = pickNextIndex(replyPool.length, lastReplyByTier[tier]);
        lastReplyByTier[tier] = nextReply;
        setReplyIndex(nextReply);
        setCelebrating(false);
        bitesRef.current = 0;
        setBites(0);
        setFresh(true);
        setReplying(true);
        setAnnounced(`${copyRef.current.bites[CUPCAKE_BITES.length]} ${replyPool[nextReply]}`);
        clearTimeout(replyTimerRef.current);
        replyTimerRef.current = setTimeout(() => setReplying(false), 2400);
      }, 1350);
    } else {
      setAnnounced(copyRef.current.bites[n - 1]);
    }
  };
  const holdStart = (e) => {
    if (e.button !== 0 || celebrating) return;
    primeAudio();
    heldRef.current = false;
    clearTimeout(holdRef.current);
    holdRef.current = setTimeout(takeBite, 450);
  };
  const holdEnd = () => clearTimeout(holdRef.current);

  const cupcakeMod = celebrating ? 'gone' : bites ? 'bitten' : fresh ? 'fresh' : '';
  const cupcakeClass = cx('cover-cupcake', cupcakeMod && `cover-cupcake--${cupcakeMod}`);

  return (
    <div className="page-body cover">
      <Checkers tone="choc" edge="top" />
      <div className="cover-inner">
        <h1 className="cover-title">{titleLines}</h1>
        <div className="cover-cupcake-stage">
          <button
            type="button"
            className="cover-cupcake-btn"
            aria-label={themeCopy.changeColor}
            onClick={cycleTheme}
            onPointerDown={holdStart}
            onPointerUp={holdEnd}
            onPointerCancel={holdEnd}
            onPointerLeave={holdEnd}
            onContextMenu={(e) => e.preventDefault()}
          >
            <span className="cover-cupcake-spin" ref={spinRef}>
              <Cupcake
                key={bites}
                className={cupcakeClass}
                bites={bites}
              />
            </span>
          </button>
          {celebrating && (
            <div className="cover-cupcake-celebrate" aria-hidden="true">
              <CupcakeCrumbs />
              <span className="cover-cupcake-gone">{themeCopy.tiers[finishTier].allGone[goneIndex]}</span>
            </div>
          )}
          {replying && (
            <span className="cover-cupcake-reply" aria-hidden="true">
              {themeCopy.tiers[finishTier].muffinReply[replyIndex]}
            </span>
          )}
        </div>
        <div className="cover-open">
          <a className="btn btn--cream" href="#/contents">
            {t.open}
          </a>
          <CoverRandom lang={lang} />
        </div>
        <span className="sr-only" aria-live="polite">
          {announced || ''}
        </span>
      </div>
      <Checkers tone="cherry" edge="bottom" />
    </div>
  );
});

/* ---------- Recipe parts ----------
   Each part can render a slice (some ingredient rows, some steps), so a recipe
   can run across several printed-book pages. `measure` renders every head
   variant for the paginator to clone from. */

function FallbackNote({ fallback, t }) {
  if (!fallback || !t.englishOnly) return null;
  return <p className="fallback-note">{t.englishOnly}</p>;
}

// Book pages after a recipe's first carry its name, like the printed sheet's page two.
const RunningHead = memo(function RunningHead({ recipe, lang }) {
  const { r, textLang, t } = useRecipeText(recipe, lang);
  return (
    <p className="running-head" data-unit="running">
      <span className="running-title" lang={textLang}>
        {r.title}
      </span>
      <span className="eyebrow">
        {t.recipeNo} {recipe.no}
      </span>
    </p>
  );
});

const RecipeHero = memo(function RecipeHero({ recipe, lang, measure = false }) {
  const { r, textLang, fallback, t } = useRecipeText(recipe, lang);
  const rt = readingCopyFor(lang);
  const facts = useMemo(() => recipeFacts(recipe, lang), [recipe, lang]);
  return (
    <header className="hero" data-unit="hero">
      <div className="hero-top">
        <p className="eyebrow">
          {t.recipeNo} {recipe.no}
        </p>
        <div className="hero-actions">
          <RecipeFav recipe={recipe} lang={lang} title={r.title} measure={measure} />
          <ShareButton recipe={recipe} lang={lang} measure={measure} />
        </div>
      </div>
      {/* Phones break the title at its title_lines; wide pages run it on one line
          where it fits, so a "Topfen-" line break joins back to "Topfenschmarren". */}
      <h1 className="recipe-title" lang={textLang}>
        {r.title_lines.map((l, i) => {
          const prevHyphen = i > 0 && r.title_lines[i - 1].endsWith('-');
          const hyphen = l.endsWith('-');
          return (
            <span key={i} className="title-line">
              {i > 0 && !prevHyphen && <span className="title-space"> </span>}
              {hyphen ? l.slice(0, -1) : l}
              {hyphen && <span className="title-hyphen">-</span>}
            </span>
          );
        })}
      </h1>
      <p className="tagline" lang={textLang}>
        {r.tagline}
      </p>
      <FallbackNote fallback={fallback} t={t} />
      {facts.length > 0 && (
        <dl
          className="facts stats"
          aria-label={rt.glanceLabel}
          style={{ '--fact-cols': Math.min(facts.length, 4) }}
        >
          {facts.map((fact, i) => (
            <div className="fact" key={`${fact.key}-${i}`} data-fact={fact.key} lang={fact.lang}>
              <dt className="fact-label">{fact.label}</dt>
              <dd className="fact-value">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {r.intro && (
        <p className="intro" lang={textLang}>
          {r.intro}
        </p>
      )}
    </header>
  );
});

const Tips = memo(function Tips({ recipe, lang, items }) {
  const { r, textLang, t } = useRecipeText(recipe, lang);
  if (!r.tips?.length) return null;
  const shown = items || r.tips.map((_, i) => i);
  return (
    <section className="tips" aria-label={items && items[0] > 0 ? `${t.tips} ${t.cont}` : t.tips} lang={textLang} data-card="tips">
      {shown.map((i) => (
        <div className="tip" key={i} data-tip={i}>
          <h3 className="tip-title">{r.tips[i].title}</h3>
          <p>{r.tips[i].text}</p>
        </div>
      ))}
    </section>
  );
});

const Credits = memo(function Credits({ recipe, lang, units }) {
  const { r, t } = useRecipeText(recipe, lang);
  const credit = amountsCreditFor(recipe, lang);
  const s = recipe.source;
  const grams = units === 'metric' && !!recipe.gramsPdf;
  const pdf = grams ? recipe.gramsPdf : recipe.pdf;
  return (
    <footer className="credits" data-unit="credits">
      {pdf && (
        <a
          className="btn btn--cherry"
          href={pdf}
          download={`${recipe.slug}${grams ? '.grams' : ''}.pdf`}
          aria-label={t.pdfLabel(r.title, grams)}
        >
          <DownloadIcon className="btn-icon" />
          {t.downloadPdf}
        </a>
      )}
      <p className="source">
        {t.source}: {s.author},{' '}
        <span className="source-name">
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.site}
          </a>
        </span>
      </p>
      {/* Keep the amounts attribution intact, alongside the recipe source. */}
      {credit ? (
        <p className="small-credit" lang={credit.lang}>
          {credit.label}: {credit.src}
        </p>
      ) : recipe.conversions ? (
        <p className="small-credit">
          {t.conversions}: <span lang={r.conversions ? lang : 'en'}>{r.conversions || recipe.conversions}</span>
        </p>
      ) : null}
    </footer>
  );
});

/* ---------- Recipe pages ---------- */

// Phone: the whole recipe on one scrolling page.
const RecipeFull = memo(function RecipeFull({ recipe, lang, units, onStartCooking }) {
  return (
    <div className="page-body recipe">
      <Checkers tone="choc" edge="top" />
      <div className="page-pad">
        <RecipeHero recipe={recipe} lang={lang} />
        <Ingredients recipe={recipe} lang={lang} units={units} />
        <Method recipe={recipe} lang={lang} onStartCooking={onStartCooking} />
        <Tips recipe={recipe} lang={lang} />
        <Macros recipe={recipe} lang={lang} />
        <Credits recipe={recipe} lang={lang} units={units} />
        <Photo recipe={recipe} lang={lang} />
      </div>
      <Checkers tone="cherry" edge="bottom" />
    </div>
  );
});

// Wide: one fixed-height book page holding the segments the paginator gave it.
const RecipePage = memo(function RecipePage({ recipe, lang, units, segs, first, onStartCooking }) {
  const closing = !first && isClosing(segs);
  // the photo, when the paginator found room for it, stands in for the cupcake
  const hasPhoto = segs.some((seg) => seg.kind === 'photo');
  return (
    <div className={cx('page-body recipe', closing && 'page-body--closing')}>
      <Checkers tone="choc" edge="top" />
      <div className={cx('page-pad', closing && 'page-pad--closing')}>
        {!first && <RunningHead recipe={recipe} lang={lang} />}
        {segs.map((seg) => {
          const props = { recipe, lang };
          if (seg.kind === 'hero') return <RecipeHero key={seg.kind} {...props} />;
          if (seg.kind === 'menu') return <Ingredients key={seg.kind} {...props} units={units} items={seg.items} cont={Boolean(seg.cont || seg.continued)} />;
          if (seg.kind === 'ticket') return <Method key={seg.kind} {...props} steps={seg.items} cont={Boolean(seg.cont || seg.continued)} onStartCooking={onStartCooking} />;
          if (seg.kind === 'tips') return <Tips key={seg.kind} {...props} items={seg.items} />;
          if (seg.kind === 'ornament') return hasPhoto ? null : <Cupcake key={seg.kind} className="closing-cupcake" />;
          if (seg.kind === 'macros') return <Macros key={seg.kind} {...props} />;
          if (seg.kind === 'photo') return <Photo key={seg.kind} {...props} height={seg.h} />;
          return <Credits key={seg.kind} {...props} units={units} />;
        })}
      </div>
      <Checkers tone="cherry" edge="bottom" />
    </div>
  );
});

// The quiet right-hand page when a recipe ends on a left page.
const BlankPage = memo(function BlankPage() {
  return (
    <div className="page-body blank-page">
      <Checkers tone="choc" edge="top" />
      <Cupcake className="blank-cupcake" />
      <Checkers tone="cherry" edge="bottom" />
    </div>
  );
});

const RecipeMeasureInner = memo(function RecipeMeasureInner({ recipe, lang, sig }) {
  return (
    <div data-src={recipe.slug} data-sig={sig}>
      <RunningHead recipe={recipe} lang={lang} />
      <RecipeHero recipe={recipe} lang={lang} measure />
      <Ingredients recipe={recipe} lang={lang} units="cups" measure />
      <Method recipe={recipe} lang={lang} measure />
      <Tips recipe={recipe} lang={lang} />
      <Macros recipe={recipe} lang={lang} />
      <Credits recipe={recipe} lang={lang} units="cups" />
      <Cupcake className="closing-cupcake" />
      <Photo recipe={recipe} lang={lang} height={160} />
    </div>
  );
});

// Hidden source for the paginator: every block of one recipe, in book order.
// Units (cups <-> g) reserve both widths in CSS and never alter pagination, so
// RecipeMeasure skips unit-only updates and caches per recipe + lang + scale.
export const RecipeMeasure = memo(
  function RecipeMeasure({ recipe, lang }) {
    const { factor, custom } = useScale(recipe);
    const sig = `${lang}|${factor}|${custom ? 1 : 0}`;
    return <RecipeMeasureInner recipe={recipe} lang={lang} sig={sig} />;
  },
  (prev, next) => prev.recipe === next.recipe && prev.lang === next.lang,
);

/* ---------- One face of the book from its layout descriptor ---------- */

export function renderFace(desc, lang, units, onStartCooking) {
  if (!desc) return null;
  switch (desc.type) {
    case 'cover':
      return <Cover lang={lang} />;
    case 'contentsLeft':
      return <ContentsLeft lang={lang} />;
    case 'contentsList':
      return <ContentsList lang={lang} withTitle={desc.withTitle} />;
    case 'recipeFull':
      return <RecipeFull recipe={desc.recipe} lang={lang} units={units} onStartCooking={onStartCooking} />;
    case 'recipePage':
      return desc.segs ? (
        <RecipePage recipe={desc.recipe} lang={lang} units={units} segs={desc.segs} first={desc.first} onStartCooking={onStartCooking} />
      ) : (
        <RecipeFull recipe={desc.recipe} lang={lang} units={units} onStartCooking={onStartCooking} />
      );
    case 'blank':
      return <BlankPage />;
    default:
      return null;
  }
}
