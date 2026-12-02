/**
 * CSA Press Studio — Core Book Formatting & Worldwide Trim Size Definitions
 * Supports 5 Genres: Poetry, Novel/Devotional, Cookbook, Kids Storybook, Coloring & Activity
 */

export type BookGenre = "poetry" | "novel" | "cookbook" | "kids-storybook" | "coloring-activity";
export type TrimSizeId = "5x8" | "5.25x8" | "5.5x8.5" | "6x9" | "7x10" | "8x10" | "8.5x8.5" | "8.5x11";
export type BindingType = "paperback" | "hardcover";
export type PaperStock = "white" | "cream" | "color";
export type FontStyleId = "serif-classic" | "serif-editorial" | "sans-modern";
export type PoetryAlignment = "left" | "optical-center" | "center";
export type CoverTemplateId = "midnight-gold" | "ivory-classic" | "velvet-poetry" | "botanical-cookbook";

export interface TrimSizeSpec {
  id: TrimSizeId;
  label: string;
  widthIn: number;
  heightIn: number;
  recommendedFor: BookGenre[];
  hardcoverSupported: boolean;
  note: string;
}

export const CHRISTINE_DEFAULT_AUTHOR_BIO = `Christine A. is a Christian author, poet, and creator of The Divine Blueprint Series (75 Books) on CSAONLINESHOP. Her writing weaves Scripture, tenderness, and stillness for readers and families walking through every season.

Explore Christine A.’s Websites & Books:
Shop All Books & Digital Passes: https://csaonlineshop.gumroad.com
Poetry Collection: https://christinea.csatravellers.com
Spiritual Books & Devotionals: https://spiritualbooks.csaonlineshop.com
The Royal Dreamer Sanctuary: https://royaldreamer.csaonlineshop.com
Children’s Bible Storybooks: https://bibybible.csaonlineshop.com
Kids Storybooks & Coloring Studios: https://bibyapp.csaonlineshop.com | https://bibycoloring.csaonlineshop.com
Main Website: https://csaonlineshop.com`;

export const CHRISTINE_DEFAULT_ALSO_BY =
  "The Divine Blueprint Series (75 Books) • Whispers Before the Dawn (Poetry) • bibyBible & Biby Bear Children’s Collection";

export const TRIM_SIZES: TrimSizeSpec[] = [
  {
    id: "5x8",
    label: '5" × 8" (Classic Poetry & Compact Trade)',
    widthIn: 5,
    heightIn: 8,
    recommendedFor: ["poetry", "novel"],
    hardcoverSupported: false,
    note: "Classic worldwide poetry & compact fiction trim (Paperback)"
  },
  {
    id: "5.25x8",
    label: '5.25" × 8" (Classic Fiction)',
    widthIn: 5.25,
    heightIn: 8,
    recommendedFor: ["novel"],
    hardcoverSupported: false,
    note: "Popular trade novel dimension (Paperback)"
  },
  {
    id: "5.5x8.5",
    label: '5.5" × 8.5" (Digest — Poetry & Fiction)',
    widthIn: 5.5,
    heightIn: 8.5,
    recommendedFor: ["poetry", "novel"],
    hardcoverSupported: true,
    note: "Accepted worldwide for both Paperback & Hardcover"
  },
  {
    id: "6x9",
    label: '6" × 9" (US Trade — #1 Global Standard)',
    widthIn: 6,
    heightIn: 9,
    recommendedFor: ["poetry", "novel", "kids-storybook"],
    hardcoverSupported: true,
    note: "Universal global standard for Novels, Poetry & Chapter Books (PB & HC)"
  },
  {
    id: "7x10",
    label: '7" × 10" (Executive Cookbook & Workbook)',
    widthIn: 7,
    heightIn: 10,
    recommendedFor: ["cookbook", "coloring-activity"],
    hardcoverSupported: true,
    note: "Compact kitchen-friendly recipe & activity workbook trim (PB & HC)"
  },
  {
    id: "8.5x8.5",
    label: '8.5" × 8.5" (Square Picture & Coloring Book)',
    widthIn: 8.5,
    heightIn: 8.5,
    recommendedFor: ["kids-storybook", "coloring-activity"],
    hardcoverSupported: true,
    note: "#1 worldwide Square Kids Storybook & Coloring trim (PB & HC)"
  },
  {
    id: "8x10",
    label: '8" × 10" (Portrait Storybook, Cookbook & Activity)',
    widthIn: 8,
    heightIn: 10,
    recommendedFor: ["cookbook", "kids-storybook", "coloring-activity"],
    hardcoverSupported: true,
    note: "Classic portrait Children’s Picture Book & Cookbook size (PB & HC)"
  },
  {
    id: "8.5x11",
    label: '8.5" × 11" (US Letter — Coloring, Activity & Cookbook)',
    widthIn: 8.5,
    heightIn: 11,
    recommendedFor: ["cookbook", "coloring-activity", "kids-storybook"],
    hardcoverSupported: true,
    note: "#1 global Coloring Book, Activity & Full Cookbook trim (PB & HC)"
  }
];

export interface BookSection {
  id: string;
  title: string;
  subtitle?: string;
  epigraph?: string;
  body: string;
  // Cookbook-specific structured fields
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  ingredients?: string;
  steps?: string;
  chefNotes?: string;
  // Shared illustration / dish / coloring artwork
  imageDataUrl?: string;
  // Coloring & Activity specific optional prompt / caption
  activityPrompt?: string;
}

export interface BookProject {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  genre: BookGenre;
  trimSize: TrimSizeId;
  binding: BindingType;
  paperStock: PaperStock;
  includeBleed: boolean;
  fontStyle: FontStyleId;
  fontSizePt: number;
  lineHeight: number;
  runningHeaders: boolean;
  pageNumbers: boolean;
  poetryOptions: {
    keepStanzasTogether: boolean;
    onePoemPerPage: boolean;
    alignment: PoetryAlignment;
    stanzaGapLines: number;
  };
  novelOptions: {
    firstLineIndentIn: number;
    dropCaps: boolean;
    sceneBreakSymbol: string;
    startChaptersOnRecto: boolean;
  };
  coloringOptions?: {
    singleSidedBlankBacks: boolean;
    showPageBorder: boolean;
  };
  frontMatter: {
    includeHalfTitle: boolean;
    includeTitlePage: boolean;
    includeCopyright: boolean;
    publisherName: string;
    copyrightYear: string;
    isbnPaperback: string;
    isbnHardcover: string;
    isbnEbook: string;
    dedication: string;
    includeToc: boolean;
  };
  backMatter: {
    aboutAuthor: string;
    alsoBy: string;
  };
  cover: {
    template: CoverTemplateId;
    bgColor: string;
    accentColor: string;
    textColor: string;
    frontImageDataUrl?: string;
    backBlurb: string;
    authorBioShort: string;
    showBarcodeBox: boolean;
    titleScale: number;
  };
  sections: BookSection[];
  updatedAt: string;
}

export function getTrimSpec(id: TrimSizeId): TrimSizeSpec {
  return TRIM_SIZES.find((t) => t.id === id) || TRIM_SIZES[3];
}

export function calculateGutterInches(pageCount: number, binding: BindingType): number {
  let base = 0.5;
  if (pageCount <= 150) base = 0.5;
  else if (pageCount <= 300) base = 0.625;
  else if (pageCount <= 500) base = 0.75;
  else if (pageCount <= 700) base = 0.875;
  else base = 1.0;

  return binding === "hardcover" ? Number((base + 0.125).toFixed(3)) : base;
}

export function calculateSpineWidthInches(
  pageCount: number,
  paperStock: PaperStock,
  binding: BindingType
): number {
  const safePages = Math.max(24, pageCount);
  const perPage =
    paperStock === "cream"
      ? 0.0025
      : paperStock === "color"
        ? 0.002347
        : 0.002252;
  const textBlock = safePages * perPage;
  const total = binding === "hardcover" ? textBlock + 0.24 : textBlock;
  return Number(Math.max(0.12, total).toFixed(4));
}

export function calculateFullWrapDimensions(
  trim: TrimSizeSpec,
  pageCount: number,
  paperStock: PaperStock,
  binding: BindingType
) {
  const spineIn = calculateSpineWidthInches(pageCount, paperStock, binding);
  const bleedIn = binding === "hardcover" ? 0.625 : 0.125;
  const boardOverhangH = binding === "hardcover" ? 0.25 : 0;
  const boardOverhangW = binding === "hardcover" ? 0.125 : 0;

  const frontW = trim.widthIn + boardOverhangW;
  const backW = trim.widthIn + boardOverhangW;
  const totalWidthIn = Number((bleedIn * 2 + backW + spineIn + frontW).toFixed(4));
  const totalHeightIn = Number((bleedIn * 2 + trim.heightIn + boardOverhangH).toFixed(4));

  return {
    totalWidthIn,
    totalHeightIn,
    spineIn,
    bleedIn,
    frontW,
    backW,
    spineTextAllowed: spineIn >= 0.25 && pageCount >= 79
  };
}

export function createStarterProject(genre: BookGenre): BookProject {
  const year = String(new Date().getFullYear());
  const baseBackMatter = {
    aboutAuthor: CHRISTINE_DEFAULT_AUTHOR_BIO,
    alsoBy: CHRISTINE_DEFAULT_ALSO_BY
  };

  if (genre === "kids-storybook") {
    return {
      id: `book_kids_${Date.now()}`,
      title: "The Little Shepherd’s Star",
      subtitle: "A Bedtime Picture Book of Courage & Kindness",
      author: "Christine A.",
      genre: "kids-storybook",
      trimSize: "8.5x8.5",
      binding: "hardcover",
      paperStock: "color",
      includeBleed: false,
      fontStyle: "serif-editorial",
      fontSizePt: 14,
      lineHeight: 1.5,
      runningHeaders: false,
      pageNumbers: true,
      poetryOptions: { keepStanzasTogether: true, onePoemPerPage: true, alignment: "left", stanzaGapLines: 1.4 },
      novelOptions: { firstLineIndentIn: 0, dropCaps: false, sceneBreakSymbol: "✦   ✦   ✦", startChaptersOnRecto: false },
      coloringOptions: { singleSidedBlankBacks: false, showPageBorder: false },
      frontMatter: {
        includeHalfTitle: false,
        includeTitlePage: true,
        includeCopyright: true,
        publisherName: "CSA Press",
        copyrightYear: year,
        isbnPaperback: "",
        isbnHardcover: "",
        isbnEbook: "",
        dedication: "For every little dreamer learning how brightly God’s love shines.",
        includeToc: true
      },
      backMatter: baseBackMatter,
      cover: {
        template: "midnight-gold",
        bgColor: "#0A1128",
        accentColor: "#D4AF37",
        textColor: "#FAF9F6",
        backBlurb:
          "High above the quiet green hills of Bethlehem, one small shepherd boy notices a gentle golden star twinkling brighter than all the rest.\n\nCrafted for read-aloud bedtimes (Ages 4–8), The Little Shepherd’s Star pairs large, easy-to-read storybook pages with warm illustrations and timeless lessons of courage, kindness, and faith.",
        authorBioShort: "Christine A. creates faith-filled children’s picture books at bibybible.csaonlineshop.com.",
        showBarcodeBox: true,
        titleScale: 1
      },
      sections: [
        {
          id: "story-1",
          title: "Chapter 1: Twilight on the Green Hill",
          subtitle: "Page Spread 1",
          epigraph: "",
          body: `As the warm sun tucked itself behind the olive trees, little David counted his woolly lambs one by one.

Every lamb was safe inside the stone fold, except the tiniest spotted lamb who loved chasing golden fireflies near the brook. David picked up his wooden staff and smiled gently. "Don’t worry, little friend," he whispered. "A good shepherd never leaves a single lamb behind."`
        },
        {
          id: "story-2",
          title: "Chapter 2: Following the Gentle Lantern",
          subtitle: "Page Spread 2",
          epigraph: "",
          body: `Down by the bubbling stream, the silver moonlight danced across the pebbles. David sang a soft Psalm as he walked so his little lamb would recognize his voice.

Sure enough, out from behind a tall cluster of lilies hopped the tiny lamb! David lifted him onto his shoulders and carried him all the way home beneath a blanket of bright, welcoming stars.`
        },
        {
          id: "story-3",
          title: "Chapter 3: Safe Under the Watchful Sky",
          subtitle: "Page Spread 3",
          epigraph: "",
          body: `Back inside the cozy sheepfold, the little lamb curled up beside his mother and closed his eyes.

David looked up at the sparkling night sky and whispered thank you. Just as a shepherd watches over his flock, God watches lovingly over every child—all through the night and into the bright morning.`
        }
      ],
      updatedAt: new Date().toISOString()
    };
  }

  if (genre === "coloring-activity") {
    return {
      id: `book_coloring_${Date.now()}`,
      title: "Joyful Hearts Coloring & Activity Book",
      subtitle: "50 Bold-Line Faith Coloring Pages, Tracing & Gentle Puzzles for Ages 4–8",
      author: "Christine A.",
      genre: "coloring-activity",
      trimSize: "8.5x11",
      binding: "paperback",
      paperStock: "white",
      includeBleed: false,
      fontStyle: "sans-modern",
      fontSizePt: 13,
      lineHeight: 1.5,
      runningHeaders: false,
      pageNumbers: true,
      poetryOptions: { keepStanzasTogether: true, onePoemPerPage: true, alignment: "left", stanzaGapLines: 1.4 },
      novelOptions: { firstLineIndentIn: 0, dropCaps: false, sceneBreakSymbol: "✦   ✦   ✦", startChaptersOnRecto: false },
      coloringOptions: {
        singleSidedBlankBacks: true,
        showPageBorder: true
      },
      frontMatter: {
        includeHalfTitle: false,
        includeTitlePage: true,
        includeCopyright: true,
        publisherName: "CSA Press",
        copyrightYear: year,
        isbnPaperback: "",
        isbnHardcover: "",
        isbnEbook: "",
        dedication: "This Coloring & Activity Book belongs to: ___________________________",
        includeToc: true
      },
      backMatter: baseBackMatter,
      cover: {
        template: "ivory-classic",
        bgColor: "#0A1128",
        accentColor: "#D4AF37",
        textColor: "#FAF9F6",
        backBlurb:
          "Hours of screen-free creativity, kindness, and joyful learning!\n\nFormatted on generous 8.5\" × 11\" single-sided pages so markers and crayons never bleed through, Joyful Hearts Coloring & Activity Book combines clean bold-line illustrations with uplifting affirmations and fun reflection prompts for young creators.",
        authorBioShort: "Discover more kids coloring books at bibycoloring.csaonlineshop.com.",
        showBarcodeBox: true,
        titleScale: 1
      },
      sections: [
        {
          id: "act-1",
          title: "Page 1: Noah’s Rainbow Promise",
          subtitle: "Coloring Sheet • Genesis 9:13",
          body: "Color the big bright rainbow arching over the wooden ark and two happy doves!",
          activityPrompt: "Activity Challenge: Count how many colors you can blend into your rainbow, then write one thing you are thankful for today:"
        },
        {
          id: "act-2",
          title: "Page 2: David’s Harp of Joy",
          subtitle: "Coloring & Drawing Activity • Psalm 23:1",
          body: "Upload your black-and-white line art illustration above, or let kids draw musical notes floating up into the clouds!",
          activityPrompt: "Draw & Write: What is your favorite happy song to sing with your family?"
        },
        {
          id: "act-3",
          title: "Page 3: Kindness Garden Maze & Reflection",
          subtitle: "Interactive Activity Page • Galatians 5:22",
          body: "Color each flower petal with a Fruit of the Spirit: Love, Joy, Peace, Patience, Kindness, Goodness, and Gentleness.",
          activityPrompt: "Kindness Mission: Circle one kind thing you will do for someone at home today!"
        }
      ],
      updatedAt: new Date().toISOString()
    };
  }

  if (genre === "poetry") {
    return {
      id: `book_poetry_${Date.now()}`,
      title: "Whispers Before the Dawn",
      subtitle: "Poems of Stillness, Grace & Quiet Renewal",
      author: "Christine A.",
      genre: "poetry",
      trimSize: "5x8",
      binding: "paperback",
      paperStock: "cream",
      includeBleed: false,
      fontStyle: "serif-classic",
      fontSizePt: 11,
      lineHeight: 1.42,
      runningHeaders: true,
      pageNumbers: true,
      poetryOptions: {
        keepStanzasTogether: true,
        onePoemPerPage: true,
        alignment: "optical-center",
        stanzaGapLines: 1.5
      },
      novelOptions: { firstLineIndentIn: 0.3, dropCaps: false, sceneBreakSymbol: "✦   ✦   ✦", startChaptersOnRecto: false },
      coloringOptions: { singleSidedBlankBacks: false, showPageBorder: false },
      frontMatter: {
        includeHalfTitle: true,
        includeTitlePage: true,
        includeCopyright: true,
        publisherName: "CSA Press",
        copyrightYear: year,
        isbnPaperback: "",
        isbnHardcover: "",
        isbnEbook: "",
        dedication: "For every quiet heart learning to breathe again in the morning light.",
        includeToc: true
      },
      backMatter: baseBackMatter,
      cover: {
        template: "midnight-gold",
        bgColor: "#0A1128",
        accentColor: "#D4AF37",
        textColor: "#FAF9F6",
        backBlurb:
          "In a hurried world, stillness feels rare.\n\nWhispers Before the Dawn gathers lyrical, Scripture-rooted poems written for early mornings, weary evenings, and the quiet spaces in between. Designed with generous margins and unhurried stanzas, each page invites you to pause, exhale, and remember you are deeply held.",
        authorBioShort: "Read more poetry at christinea.csatravellers.com & spiritualbooks.csaonlineshop.com.",
        showBarcodeBox: true,
        titleScale: 1
      },
      sections: [
        {
          id: "poem-1",
          title: "I. Before the House Wakes",
          subtitle: "Morning Stillness",
          epigraph: "“In the morning, Lord, you hear my voice.” — Psalm 5:3",
          body: `Before the kettle hums its silver song,
Before the day asks anything of me,
A ribbon of pale amber slips along
The quiet sill where shadows used to be.

I do not bring a polished prayer today,
Nor gilded words arranged in tidy rows—
I only bring the breath I could not say,
And lay it where the living water flows.

How gentle is the Shepherd of the dawn,
Who never hurries bruised or bending reeds,
Who stays beside the heart when strength is gone
And knows before we whisper what we need.`
        },
        {
          id: "poem-2",
          title: "II. A Table in the Wilderness",
          subtitle: "Quiet Provision",
          epigraph: "",
          body: `You set a linen table in the sand,
Where nothing green had promised it would grow;
You poured sweet oil with an unhurried hand
And bade the weary traveler sit low.

No storm could blow the candlelight away,
No clamor steal the sweetness of the bread;
For peace is not the absence of the fray,
It is the quiet table You have spread.

So let the desert wind speak what it will—
My cup is full, my anxious heart is still.`
        },
        {
          id: "poem-3",
          title: "III. Keep Every Stanza Whole",
          subtitle: "On Sacred Rhythm",
          epigraph: "",
          body: `Some lines belong together on the page,
Like footsteps walking steadily in pair;
No hurried break should tear them mid-refrain,
For silence too is woven into prayer.

Each pause between the verses holds a breath,
A quiet room where mercy can unfold—
Until the final cadence comes to rest
In quiet gold.`
        }
      ],
      updatedAt: new Date().toISOString()
    };
  }

  if (genre === "cookbook") {
    return {
      id: `book_cookbook_${Date.now()}`,
      title: "The Warm Table Kitchen",
      subtitle: "60 Wholesome Family Recipes for Unhurried Gatherings",
      author: "Christine A.",
      genre: "cookbook",
      trimSize: "8.5x11",
      binding: "hardcover",
      paperStock: "color",
      includeBleed: false,
      fontStyle: "serif-editorial",
      fontSizePt: 11,
      lineHeight: 1.4,
      runningHeaders: true,
      pageNumbers: true,
      poetryOptions: { keepStanzasTogether: true, onePoemPerPage: true, alignment: "left", stanzaGapLines: 1.4 },
      novelOptions: { firstLineIndentIn: 0.25, dropCaps: false, sceneBreakSymbol: "✦   ✦   ✦", startChaptersOnRecto: false },
      coloringOptions: { singleSidedBlankBacks: false, showPageBorder: false },
      frontMatter: {
        includeHalfTitle: true,
        includeTitlePage: true,
        includeCopyright: true,
        publisherName: "CSA Press",
        copyrightYear: year,
        isbnPaperback: "",
        isbnHardcover: "",
        isbnEbook: "",
        dedication: "For every kitchen where laughter rises faster than the bread.",
        includeToc: true
      },
      backMatter: baseBackMatter,
      cover: {
        template: "botanical-cookbook",
        bgColor: "#233D32",
        accentColor: "#D4AF37",
        textColor: "#FAF9F6",
        backBlurb:
          "Gather around the table without kitchen stress.\n\nThe Warm Table Kitchen brings together nourishing breakfasts, comforting one-pot dinners, and golden weekend bakes designed for real families. Clear ingredients, calm step-by-step instructions, and heartfelt host notes make every recipe effortless.",
        authorBioShort: "Explore Christine A.’s books at spiritualbooks.csaonlineshop.com.",
        showBarcodeBox: true,
        titleScale: 1
      },
      sections: [
        {
          id: "recipe-1",
          title: "Golden Honey Oat Skillet Bread",
          subtitle: "Sunday Breakfast & Warm Sides",
          prepTime: "15 mins",
          cookTime: "35 mins",
          servings: "8 slices",
          body: "A tender, lightly sweet loaf with a crisp oat-studded crust that fills the whole house with warmth.",
          ingredients: `2 cups all-purpose or spelt flour
1 cup old-fashioned rolled oats (plus 2 tbsp for topping)
2 tsp baking powder
1/2 tsp fine sea salt
1 cup warm buttermilk or plain yogurt thinned with milk
1/3 cup raw wildflower honey
4 tbsp melted unsalted butter
1 large egg, room temperature`,
          steps: `Preheat your oven to 375°F (190°C) and lightly butter a 9-inch cast-iron skillet or round cake pan.
In a large mixing bowl, whisk together the flour, rolled oats, baking powder, and sea salt until evenly combined.
In a separate pitcher, whisk the warm buttermilk, honey, melted butter, and egg until smooth.
Pour the wet ingredients into the dry ingredients and fold gently with a wooden spoon just until no dry flour streaks remain—avoid overmixing.
Spread the batter into the prepared skillet, scatter the extra 2 tablespoons of oats across the top, and bake for 32–35 minutes until golden brown and a toothpick comes out clean.
Cool for 10 minutes before slicing warm and serving with salted butter.`,
          chefNotes: "Stir in 1/2 cup chopped toasted walnuts or dried cranberries for a festive holiday loaf."
        },
        {
          id: "recipe-2",
          title: "Herb-Roasted Lemon Chicken & Root Medley",
          subtitle: "One-Pan Family Supper",
          prepTime: "20 mins",
          cookTime: "45 mins",
          servings: "4–6 servings",
          body: "Bright citrus, sweet carrots, and crispy rosemary potatoes roast together in one effortless sheet pan.",
          ingredients: `6 bone-in, skin-on chicken thighs, patted dry
1 lb baby gold potatoes, halved
4 medium carrots, cut into 2-inch pieces
1 red onion, cut into thick wedges
3 tbsp extra-virgin olive oil
Juice and zest of 1 large lemon
4 cloves garlic, minced
2 tsp fresh rosemary, finely chopped
1 1/2 tsp sea salt and 1/2 tsp cracked black pepper`,
          steps: `Preheat oven to 425°F (220°C) and line a large rimmed baking sheet with parchment paper.
Toss potatoes, carrots, and red onion with 2 tablespoons olive oil, half the garlic, and half the salt and rosemary; spread evenly across the pan.
Rub the chicken thighs with the remaining olive oil, lemon zest, garlic, salt, and pepper, then nestle them skin-side up among the vegetables.
Roast for 40–45 minutes until the chicken skin is crisp and golden (165°F internal temperature) and the root vegetables are caramelized.
Drizzle fresh lemon juice over the pan right out of the oven and serve family-style.`,
          chefNotes: "Spoon the pan juices over warm rice or crusty skillet bread so none of the herb-lemon flavor goes to waste."
        }
      ],
      updatedAt: new Date().toISOString()
    };
  }

  // Novel / Devotional starter
  return {
    id: `book_novel_${Date.now()}`,
    title: "The Lantern Keeper’s Promise",
    subtitle: "A Novel of Courage, Grace & Homecoming",
    author: "Christine A.",
    genre: "novel",
    trimSize: "6x9",
    binding: "paperback",
    paperStock: "cream",
    includeBleed: false,
    fontStyle: "serif-classic",
    fontSizePt: 11,
    lineHeight: 1.45,
    runningHeaders: true,
    pageNumbers: true,
    poetryOptions: { keepStanzasTogether: true, onePoemPerPage: true, alignment: "left", stanzaGapLines: 1.4 },
    novelOptions: { firstLineIndentIn: 0.3, dropCaps: true, sceneBreakSymbol: "✦   ✦   ✦", startChaptersOnRecto: false },
    coloringOptions: { singleSidedBlankBacks: false, showPageBorder: false },
    frontMatter: {
      includeHalfTitle: true,
      includeTitlePage: true,
      includeCopyright: true,
      publisherName: "CSA Press",
      copyrightYear: year,
      isbnPaperback: "",
      isbnHardcover: "",
      isbnEbook: "",
      dedication: "To everyone still carrying a quiet light through a long night.",
      includeToc: true
    },
    backMatter: baseBackMatter,
    cover: {
      template: "ivory-classic",
      bgColor: "#0A1128",
      accentColor: "#D4AF37",
      textColor: "#FAF9F6",
      backBlurb:
        "When the harbor lantern goes dark for the first time in forty years, only one unspoken promise can guide a fractured town home.\n\nSet along a windswept coastal ridge, The Lantern Keeper’s Promise is a deeply moving story of forgiveness, quiet faith, and the unexpected grace waiting just past midnight.",
      authorBioShort: "Explore Christine A.’s books at spiritualbooks.csaonlineshop.com & christinea.csatravellers.com.",
      showBarcodeBox: true,
      titleScale: 1
    },
    sections: [
      {
        id: "chap-1",
        title: "Chapter One",
        subtitle: "The Harbor at Dusk",
        epigraph: "“The light shines in the darkness, and the darkness has not overcome it.”",
        body: `Rain had been tapping against the glass panes of the harbor house since noon, soft and persistent as an unanswered question. Eleanor stood beside the brass oil lamp, her fingers tracing the small dent her grandfather had left near its base thirty winters earlier.

Down below the bluff, fishing boats rocked gently against their moorings. Most neighbors assumed the old beacon on Cedar Point was merely a relic now that modern buoys flashed along the channel. Yet every evening at twilight, someone still climbed the stone steps to strike a match.

***

“You don’t have to carry every watch by yourself,” Daniel said quietly from the doorway, shaking rain from his coat.

Eleanor turned, surprised by the steadiness in his voice. For months she had braced for farewells; she had almost forgotten what it sounded like when someone offered to stay.`
      },
      {
        id: "chap-2",
        title: "Chapter Two",
        subtitle: "Letters in the Cedar Chest",
        epigraph: "",
        body: `Morning arrived with a washed-clean sky and gulls wheeling over silver water. On the oak table lay a bundle of linen envelopes tied with twine—letters dated twenty years before Eleanor was born.

She untied the knot slowly. Inside the very first envelope was a single folded map of the coastline and a note written in familiar slanted ink: Keep the wick trimmed, child. Someone further out at sea is still looking for the shore.`
      }
    ],
    updatedAt: new Date().toISOString()
  };
}
