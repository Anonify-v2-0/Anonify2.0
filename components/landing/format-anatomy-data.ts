import type { DocumentKind } from "@/types/document"

/**
 * Where a value can hide in each format, for the landing page's exploded view.
 *
 * Every layer here is one the pipeline actually reads and the export actually
 * sweeps, as docs/pipelines.md describes it, and every address is the shape
 * the span ids really take. The values drawn on the layers are invented.
 *
 * `text` lines are drawn literally; a stretch inside «» is a value the scan
 * finds.
 */

export type LayerKind =
  | "page"
  | "header"
  | "notes"
  | "comments"
  | "grid"
  | "hiddenGrid"
  | "strings"
  | "slide"
  | "slideOutline"
  | "ocr"
  | "annot"
  | "mail"
  | "quote"
  | "attachment"
  | "photo"
  | "faces"
  | "code"

export type Layer = {
  label: string
  /** Where it lives, as the pipeline addresses it. */
  address: string
  kind: LayerKind
  text?: string[]
}

export type FormatAnatomy = {
  id: string
  name: string
  /** The kinds this entry stands for, for its icon and to cover the register. */
  kinds: DocumentKind[]
  tagline: string
  layers: Layer[]
}

export const FORMAT_ANATOMY: FormatAnatomy[] = [
  {
    id: "docx",
    name: "Word",
    kinds: ["docx"],
    tagline: "The body is one of six text parts.",
    layers: [
      { label: "Body", address: "word/document.xml", kind: "page" },
      {
        label: "Headers & footers",
        address: "word/header1.xml#p3r1",
        kind: "header",
      },
      {
        label: "Footnotes & endnotes",
        address: "word/footnotes.xml",
        kind: "notes",
      },
      { label: "Comments", address: "word/comments.xml", kind: "comments" },
    ],
  },
  {
    id: "xlsx",
    name: "Excel",
    kinds: ["xlsx"],
    tagline: "One value, six places to keep it.",
    layers: [
      { label: "Visible cells", address: "Sheet1!B2", kind: "grid" },
      {
        label: "Hidden rows & columns",
        address: "Sheet1!4:4",
        kind: "hiddenGrid",
      },
      { label: "Hidden sheets", address: "Payroll · hidden", kind: "grid" },
      {
        label: "Formula cache",
        address: "<f>B2</f>",
        kind: "code",
        text: ['<c r="D2">', "  <f>B2*12</f>", "  <v>«54000»</v>", "</c>"],
      },
      {
        label: "Shared strings",
        address: "xl/sharedStrings.xml",
        kind: "strings",
      },
    ],
  },
  {
    id: "pptx",
    name: "PowerPoint",
    kinds: ["pptx"],
    tagline: "Four places, one of them on screen.",
    layers: [
      { label: "Slides", address: "ppt/slides/slide2.xml#p0r1", kind: "slide" },
      { label: "Speaker notes", address: "ppt/notesSlides/", kind: "notes" },
      { label: "Layouts", address: "ppt/slideLayouts/", kind: "slideOutline" },
      { label: "Master", address: "ppt/slideMasters/", kind: "slideOutline" },
    ],
  },
  {
    id: "pdf",
    name: "PDF",
    kinds: ["pdf"],
    tagline: "A box drawn over text is still text.",
    layers: [
      { label: "The page you see", address: "rendered", kind: "page" },
      {
        label: "Text operators",
        address: "content stream · Tj",
        kind: "code",
        text: [
          "BT /F1 11 Tf",
          "72 712 Td",
          "(«Margaret Ellison») Tj",
          "0 -14 Td",
          "(Acct «DE89 3704 0044») Tj",
          "ET",
        ],
      },
      { label: "Scanned pages", address: "OCR word boxes", kind: "ocr" },
      { label: "Annotations", address: "/Annots · /Redact", kind: "annot" },
    ],
  },
  {
    id: "eml",
    name: "Email",
    kinds: ["eml"],
    tagline: "A tree, not a text file with a header.",
    layers: [
      { label: "Body", address: "part:0.1/body#248", kind: "mail" },
      {
        label: "Headers",
        address: "part:0/header:from[0]",
        kind: "code",
        text: [
          "From: «Margaret Ellison» <«m.ellison@…»>",
          "To: claims@harbourline.example",
          "Cc: «j.okafor@…»",
          "Subject: Policy «HLX-4471-0093»",
        ],
      },
      { label: "Quoted replies", address: "> On Tue, … wrote", kind: "quote" },
      {
        label: "Attachment filenames",
        address: "part:0.3/filename",
        kind: "attachment",
      },
      {
        label: "Nested messages",
        address: "part:0.2.msg/header:to[0]",
        kind: "mail",
      },
    ],
  },
  {
    id: "mbox",
    name: "Mailbox",
    kinds: ["mbox"],
    tagline: "Hundreds of messages, one review.",
    layers: [
      { label: "message-0001.eml", address: "From  Tue Mar 3", kind: "mail" },
      { label: "message-0002.eml", address: "From  Tue Mar 3", kind: "mail" },
      { label: "message-0003.eml", address: "From  Wed Mar 4", kind: "mail" },
      { label: "message-0004.eml", address: "From  Thu Mar 5", kind: "mail" },
      {
        label: "… message-0900.eml",
        address: "decisions carry across",
        kind: "mail",
      },
    ],
  },
  {
    id: "image",
    name: "Images",
    kinds: ["image"],
    tagline: "Pixels, or it did not happen.",
    layers: [
      { label: "Pixels", address: "re-encoded", kind: "photo" },
      { label: "Text in the image", address: "OCR word boxes", kind: "ocr" },
      { label: "Faces, plates, badges", address: "vision pass", kind: "faces" },
      {
        label: "EXIF & GPS",
        address: "metadata",
        kind: "code",
        text: [
          "Artist      «M. Ellison»",
          "Make        Pixel 9",
          "GPSLatitude «53.7965 N»",
          "GPSLongitude «1.5478 W»",
        ],
      },
    ],
  },
  {
    id: "csv",
    name: "CSV · TSV",
    kinds: ["csv", "tsv"],
    tagline: "A grid, parsed rather than split.",
    layers: [
      { label: "Cells", address: "row 4 · col 2", kind: "grid" },
      {
        label: "Quoted fields",
        address: '"…, …"',
        kind: "code",
        text: [
          "id,name,city",
          '4,"«Ellison, Margaret»",Leeds',
          '5,"«Okafor, J.»",York',
        ],
      },
      {
        label: "Line breaks in values",
        address: '"…\\n…"',
        kind: "code",
        text: ['6,"«22 Wharf Road»', '«Leeds LS1 4AP»",UK'],
      },
    ],
  },
  {
    id: "text",
    name: "Text · RTF",
    kinds: ["txt", "rtf"],
    tagline: "Visible text is not contiguous.",
    layers: [
      { label: "Visible text", address: "text#1042", kind: "page" },
      {
        label: "Split by formatting",
        address: "{\\b jo}hn",
        kind: "code",
        text: [
          "{\\b «jo»}«hn»@{\\i «example»}.com",
          "\\par Dear {\\b «Margaret»}",
        ],
      },
      {
        label: "Escaped characters",
        address: "\\'e9",
        kind: "code",
        text: ["«Ren\\'e9e Fran\\'e7ois»", "\\u233? \\u231?"],
      },
    ],
  },
]
