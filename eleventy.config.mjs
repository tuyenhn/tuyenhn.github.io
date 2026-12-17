import { RenderPlugin } from "@11ty/eleventy";
import eleventyLucideicons from "@grimlink/eleventy-plugin-lucide-icons";
import postcssPlugin from "@jgarber/eleventy-plugin-postcss";
import { evaluate } from "@mdx-js/mdx";
import markdownItKatex from "@vscode/markdown-it-katex";
import markdownItAnchor from "markdown-it-anchor";
import markdownItFootnote from "markdown-it-footnote";
import yaml from "js-yaml";
import katex from "katex";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import * as runtime from "react/jsx-runtime";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import scrolly from "./_config/scrolly.mjs";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

// LaTeX math in posts (.md and .mdx), rendered to HTML at build time by KaTeX: `$...$` inline, `$$ ... $$` for a display block.
// A LaTeX error shows in red in the post instead of stopping the build. Add your own macros to `macros`.
const katexOptions = {
    throwOnError: false,
    macros: {
        "\\argmin": "\\operatorname*{arg\\,min}",
        "\\argmax": "\\operatorname*{arg\\,max}"
    }
};

// For the blog list summary: put the TeX source (`$x^2$`) in place of each KaTeX output,
// because the plain text of KaTeX HTML holds every symbol two or three times
const katexToTex = (html) => {
    const htmlPartStart = '<span class="katex-html"';
    let out = "";
    let pos = 0;
    // remove the visual part (nested spans) of each formula
    for (let start = html.indexOf(htmlPartStart); start !== -1; start = html.indexOf(htmlPartStart, pos)) {
        out += html.slice(pos, start);
        const spanTag = /<span\b|<\/span>/g;
        spanTag.lastIndex = start;
        let depth = 0;
        pos = html.length;
        for (let tag = spanTag.exec(html); tag; tag = spanTag.exec(html)) {
            depth += tag[0] === "</span>" ? -1 : 1;
            if (depth === 0) {
                pos = spanTag.lastIndex;
                break;
            }
        }
    }
    out += html.slice(pos);
    // the MathML part keeps the TeX source in an <annotation>
    return out.replace(/<math\b[\s\S]*?<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>[\s\S]*?<\/math>/g, (_, tex) => `$${tex.trim()}$`);
};


const tailwindColors = ['red',
    'orange',
    'amber',
    'yellow',
    'lime',
    'green',
    'emerald',
    'teal',
    'cyan',
    'sky',
    'blue',
    'indigo',
    'violet',
    'purple',
    'fuchsia',
    'pink',
    'rose',
    'slate',
    'gray',
    'zinc',
    'neutral',
    'stone'
];

const getTagSet = () => {
    // Read `things` yaml
    const things = yaml.load(readFileSync("./_data/things.yml"));

    return new Set(things.map((thing) => thing.tags).flat().sort((a, b) => {
        return a.toLowerCase().localeCompare(b.toLowerCase());
    }));
};

const getColorMap = () => {
    const tagSet = [...getTagSet()];

    return Object.fromEntries(tagSet.map((tag, i) => [tag, tailwindColors[i % tailwindColors.length]]));
};

// Markdown is plain Markdown (no Liquid/Nunjucks pass first), so code such as R `{{ var }}` stays as written.
// To use Nunjucks shortcodes in one post, add `templateEngineOverride: njk,md` to its front matter.
export const config = {
    markdownTemplateEngine: false
};

// Blog posts: one folder per post, `blog/<slug>/index.md` (or `.mdx`); images go in the same folder
const blogPostGlob = "blog/*/index.{md,mdx}";

// Dates show as calendar days in this time zone. A YAML date (`2026-11-23`) is UTC midnight, which is the same day here;
// a real timestamp (`date: changed`, `git Created`, `Last Modified`) shows the local day, not the UTC day.
// (Keep a time zone at UTC or east of it: west of UTC, a YAML date would show as the day before.)
const siteTimeZone = "Asia/Ho_Chi_Minh";

const postDateFormat = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: siteTimeZone
});

const isoDateFormat = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: siteTimeZone
});

// Reading time of a post ("11 min read"): the reading speed for the text, in words per minute.
// 200 is for technical text with math and code; general non-fiction is approximately 240.
const readingWordsPerMinute = 200;

// `date: changed` in front matter: the time of the first build after the last change to the post file.
// This file keeps the date and a hash of the file for each post: commit it with the post and `docs/`.
// To set a date by hand, change `date` in this file and do not change `sha256`.
const postDatesPath = "./_config/post-dates.json";

export default async function (eleventyConfig) {
    // Set ouput dir (`docs` for GH Pages)
    eleventyConfig.setOutputDirectory("docs");

    // Blog posts, newest first
    eleventyConfig.addCollection("posts", (collectionApi) => {
        return [...collectionApi.getFilteredByGlob(blogPostGlob)].reverse();
    });

    // Copy the images and scripts that sit next to the posts (thumbnails, figures, interactive demos)
    eleventyConfig.addPassthroughCopy("blog/**/*.{png,jpg,jpeg,gif,webp,avif,svg,js}");

    // `date: changed` in front matter: if the hash of the post file is the same as in `postDatesPath`, the date stays;
    // if not (or the post is new), the date becomes the time of this build. A build with no change to the post keeps its date.
    const postDates = existsSync(postDatesPath) ? JSON.parse(readFileSync(postDatesPath, "utf8")) : {};
    let postDatesChanged = false;
    // the build writes this file: a write must not start one more build in `--serve`
    eleventyConfig.watchIgnores.add(postDatesPath);

    eleventyConfig.addDateParsing(function (dateValue) {
        if (typeof dateValue !== "string" || dateValue.toLowerCase() !== "changed") {
            return;
        }
        const inputPath = this.page.inputPath.replace(/^\.\//, "");
        // CRLF and LF line endings give the same hash, so a save from a Windows editor does not change the date
        const content = readFileSync(inputPath, "utf8").replace(/\r\n/g, "\n");
        const sha256 = createHash("sha256").update(content).digest("hex");
        if (postDates[inputPath]?.sha256 !== sha256) {
            postDates[inputPath] = { date: new Date().toISOString(), sha256 };
            postDatesChanged = true;
        }
        return new Date(postDates[inputPath].date);
    });

    eleventyConfig.on("eleventy.after", () => {
        // remove the posts that were deleted or moved
        for (const inputPath of Object.keys(postDates)) {
            if (!existsSync(inputPath)) {
                delete postDates[inputPath];
                postDatesChanged = true;
            }
        }
        if (postDatesChanged) {
            const sorted = Object.fromEntries(Object.entries(postDates).sort(([a], [b]) => a.localeCompare(b)));
            writeFileSync(postDatesPath, `${JSON.stringify(sorted, null, 2)}\n`);
            postDatesChanged = false;
        }
    });

    // Post dates: "23 November 2026" for display, "2026-11-23" for `<time datetime>`
    eleventyConfig.addFilter("readableDate", (date) => postDateFormat.format(date));
    eleventyConfig.addFilter("isoDate", (date) => {
        const parts = Object.fromEntries(isoDateFormat.formatToParts(date).map((part) => [part.type, part.value]));
        return `${parts.year}-${parts.month}-${parts.day}`;
    });

    // A path relative to the post folder (`cover.jpg`) becomes `/blog/<slug>/cover.jpg`;
    // absolute paths (`/assets/x.png`) and full URLs stay as they are
    eleventyConfig.addFilter("postAsset", (src, postUrl) => {
        return /^(\/|[a-z][a-z0-9+.-]*:)/i.test(src) ? src : postUrl + src.replace(/^\.\//, "");
    });

    // Summary for the blog list: the text of the paragraphs (no headings, code, images, or footnotes), cut at a word.
    // The output still holds the HTML entities of the rendered post, so use it with `| safe`.
    eleventyConfig.addFilter("excerpt", (html = "", maxLength = 300) => {
        const withoutFootnotes = katexToTex(html)
            // the footnotes at the end (.md: `class="footnotes"`, .mdx: `data-footnotes`)
            .replace(/<section\b[^>]*(?:class="footnotes"|data-footnotes)[^>]*>[\s\S]*?<\/section>/g, "")
            // the footnote numbers in the text
            .replace(/<sup\b[^>]*>\s*<a\b[^>]*(?:data-footnote-ref|href="#fn)[^>]*>[\s\S]*?<\/a>\s*<\/sup>/g, "");
        const text = [...withoutFootnotes.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)]
            .map((match) => match[1].replace(/<[^>]+>/g, ""))
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();

        return text.length > maxLength ? `${text.slice(0, maxLength).replace(/\s+\S*$/, "")}…` : text;
    });

    // Reading time for the post page and the blog list ("11 min read", at least 1 minute), from the rendered post:
    //   - the words of all the text (also code, footnotes, and the text in <details> boxes), at `readingWordsPerMinute`;
    //     a formula counts as the words of its TeX source;
    //   - time to look at each figure (<img>, <svg>, <video>, <canvas>, <iframe>): 12 s for the first one,
    //     1 s less for each next one, and 3 s for the 10th one and all after it. The text in an <svg> is not counted as words.
    eleventyConfig.addFilter("readingTime", (html = "") => {
        // remove the visual part of each formula: its <svg> elements are not figures, and its text repeats the symbols
        const withTex = katexToTex(html);
        const figureCount = (withTex.match(/<(?:img|svg|video|canvas|iframe)\b/g) ?? []).length;
        const text = withTex
            .replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/g, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/&nbsp;|&#160;/g, " ");
        const wordCount = (text.match(/\S+/g) ?? []).length;

        let figureSeconds = 0;
        for (let i = 0; i < figureCount; i++) {
            figureSeconds += Math.max(12 - i, 3);
        }

        const minutes = Math.max(1, Math.round(wordCount / readingWordsPerMinute + figureSeconds / 60));
        return `${minutes} min read`;
    });

    // Plugins
    eleventyConfig.addPlugin(postcssPlugin);
    eleventyConfig.addPlugin(RenderPlugin);
    eleventyConfig.addPlugin(eleventyLucideicons,);

    // Add YAML data file support
    eleventyConfig.addDataExtension("yml", (contents) => yaml.load(contents));

    // Put tag set into 11ty Collections
    eleventyConfig.addCollection("tagSet", () => [...getTagSet()]);

    // Get color map based on tags
    const colorMap = getColorMap();
    console.log(colorMap);

    // Nunjucks shortcode for tag labels
    eleventyConfig.addNunjucksShortcode("tag", function (taglabel, color) {
        const lbl_color = (typeof color === 'undefined') ? colorMap[taglabel] : color;

        return `
        <div class="tag-label inline-block relative py-1 my-0.5 text-sm" data-tag="${taglabel}">
            <div class="absolute inset-0 text-${lbl_color}-200 flex">
                <svg height="100%" viewBox="0 0 50 100">
                    <path
                        d="M49.9,0a17.1,17.1,0,0,0-12,5L5,37.9A17,17,0,0,0,5,62L37.9,94.9a17.1,17.1,0,0,0,12,5ZM25.4,59.4a9.5,9.5,0,1,1,9.5-9.5A9.5,9.5,0,0,1,25.4,59.4Z"
                        fill="currentColor" />
                </svg>
                <div class="flex-grow h-full -ml-px bg-${lbl_color}-200 rounded-md rounded-l-none"></div>
            </div>
            <span class="relative text-${lbl_color}-500 font-semibold pr-px">
                <span>&nbsp;&nbsp;&nbsp;</span>
                ${taglabel}
                <span>&nbsp;</span>
            </span>
        </div>`;
    });

    // Passthrough copy font(s)
    // eleventyConfig.addPassthroughCopy("assets/fonts");

    // LaTeX math: KaTeX version for the stylesheet link in `base.njk`, and the math plugin for .md files
    eleventyConfig.addGlobalData("katexVersion", katex.version);
    eleventyConfig.amendLibrary("md", (mdLib) => mdLib.use(markdownItKatex.default ?? markdownItKatex, katexOptions));

    // Footnotes in .md files (`text[^1]` ... `[^1]: note`); the number shows as `1`, not `[1]` or `1:1`, the same as in .mdx.
    // The script in `post.njk` shows a footnote in a box when the reader hovers over its number.
    eleventyConfig.amendLibrary("md", (mdLib) => {
        mdLib.use(markdownItFootnote);
        mdLib.renderer.rules.footnote_caption = (tokens, idx) => `${tokens[idx].meta.id + 1}`;
    });

    // Heading ids (`## HPO basics` becomes `<h2 id="hpo-basics" tabindex="-1">`), for links to a section and for the progress tracker
    // (`_includes/progress-tracker.njk`). Two headings with the same text get `id`, `id-1`, ... The .mdx posts get their ids from `rehype-slug` below.
    eleventyConfig.amendLibrary("md", (mdLib) => mdLib.use(markdownItAnchor, { slugify: eleventyConfig.getFilter("slugify") }));

    // Scrollytelling in .md posts (`::: scrolly` ... `:::`): see `_config/scrolly.mjs`.
    // `post.njk` loads Scrollama (copied from node_modules) and `_includes/scrolly.njk` only on posts that use it.
    eleventyConfig.amendLibrary("md", (mdLib) => mdLib.use(scrolly));
    eleventyConfig.addPassthroughCopy({ "node_modules/scrollama/build/scrollama.min.js": "assets/vendor/scrollama.min.js" });
    // `{highlight}` puts the SVG files of the post into its page, so a change to an SVG must build the posts again.
    // Keep `md,mdx` in this glob: chokidar 3 lets a `blog/**` glob (this one or the passthrough copy above) take the
    // `blog/` folders, and then the default `./**/*.md` glob does not watch the posts, so `--serve` does not see a change to them.
    eleventyConfig.addWatchTarget("./blog/**/*.{md,mdx,svg}");

    // MDX support (with LaTeX math, heading ids, and GitHub Markdown: footnotes, tables, strikethrough, task lists)
    eleventyConfig.addExtension("mdx", {
        compile: async (str, inputPath) => {
            const { default: mdxContent } = await evaluate(str, {
                ...runtime,
                baseUrl: pathToFileURL(inputPath),
                remarkPlugins: [remarkGfm, remarkMath],
                rehypePlugins: [rehypeSlug, [rehypeKatex, katexOptions]]
            });

            return async function (data) {
                let res = await mdxContent(data);
                return renderToStaticMarkup(res);
            };
        }
    });
    eleventyConfig.addTemplateFormats("mdx");
};