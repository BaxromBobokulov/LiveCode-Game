import { placeholderChapters } from '../engine/library'

// The Library books (spec 0006, AC-1). Each book follows its source's own
// chapters, typed in array order. A chapter's typing text is its paragraphs
// joined by one space (`chapterText` in engine/library.ts).
//
// Rules for the text (checked by books.test.ts, AC-2): plain ASCII letters
// for `en` and `uz` (Uzbek writes oʻ, gʻ and the tutuq belgisi with the plain
// apostrophe '), Cyrillic for `ru`. No quote marks, em dashes, `ʻ` or `…`.
//
// Book ids and chapter ids are permanent once shipped: saved progress is
// keyed by them. To add chapters, add entries to a book's `chapters` array
// with new ids; existing ids must never change.

export type BadgeColor = 'accent' | 'gold' | 'violet' | 'teal' | 'success'

export type Chapter = {
  id: string
  /** Display only; not checked against the character set. */
  title: string
  paragraphs: readonly string[]
}

export type Book = {
  id: string
  title: string
  author: string
  language: 'en' | 'ru' | 'uz'
  color: BadgeColor
  chapters: readonly Chapter[]
}

/**
 * O'tkan kunlar, Abdulla Qodiriy (1926). Public domain (the author died in
 * 1938). Source: the Uzbek Wikisource transcription.
 *
 * A starter set of 3 chapters, not the whole novel. Chapter ids follow the
 * novel's own chapter numbers (`bob-25` is chapter 25), so chapters added
 * later, before or after these, never change an existing id.
 */
const OTKAN_KUNLAR_CHAPTERS: readonly Chapter[] = [
  {
    id: 'bob-25',
    title: '25. Unutmaysizmi?..',
    paragraphs: [
      "Bu gal o'z odatidan o'n kunlar chamasi kechikkani uchun, balki kutib o'lturgandir, deb o'ylab haligi yurak o'ynog'isi tag'in ham kuchaydi va yo'lakdan mehmonxona havlisiga chiqgach, ixtiyorsiz otining bo'yniga suyalib to'xtamoqqa majbur bo'ldi. Bu burilish ma'nosiga Otabek allaqachon tushunib qolgan, bu o'zining kechikib uni zoriqdirgani uchun edi. Kechikish uchun bunchalik araz qilgan bu go'zalning kundash uchun qandog' holga tushmog'i ma'lum edi. Otabek tamom bir esankirashda qoldi. Otabekning kirib o'lturganiga bir necha daqiqa fursat o'tkan bo'lsa ham hamon Kumush uydan chiqmadi, arazini qattig' ushlagancha o'lturib oldi.",
    ],
  },
  {
    id: 'bob-32',
    title: '32. Unutolmasa nima qilsin',
    paragraphs: [
      "Shuning uchun Otabekning qayg'ulik hollari, uyqusiz mutolaada o'tkan tunlari va umuman undagi o'zgarishlar bu to'g'rida Hasanalini o'ylatsa-da, sababini so'rashga botirligi yetmas va so'rashni ham foydasiz deb bilar edi. Otabek tashakkur etkansimon Hasanaliga kulib qaradi va o'zining bu ketishidan rizosizlik bildirgan kabi entikib tin oldi. Hasanali so'zni urintirib Otabekni o'z holiga qo'ymas edi.",
    ],
  },
  {
    id: 'bob-45',
    title: '45. Maktub',
    paragraphs: [
      "Yusuf savdosida beqaror Zulayho ismidan, Majnun ishqida yig'lagan Layli otidan sizga boshimdagi sochlarimning tuklaricha behad salom. Mendan haddu hisobsiz gunoh, sizdan kechirish. O'tkan ishga salavot.",
    ],
  },
]

export const BOOKS: readonly Book[] = [
  {
    id: 'otkan-kunlar',
    title: "O'tkan kunlar",
    author: 'Abdulla Qodiriy',
    language: 'uz',
    color: 'gold',
    chapters: OTKAN_KUNLAR_CHAPTERS,
  },
  {
    id: 'mahbub-ul-qulub',
    title: 'Mahbub ul-qulub',
    author: 'Alisher Navoiy',
    language: 'uz',
    color: 'teal',
    chapters: placeholderChapters('Mahbub ul-qulub', 'uz', 3, 4),
  },
  {
    id: 'christmas-carol',
    title: 'A Christmas Carol',
    author: 'Charles Dickens',
    language: 'en',
    color: 'accent',
    chapters: placeholderChapters('A Christmas Carol', 'en', 3, 4),
  },
  {
    id: 'study-in-scarlet',
    title: 'A Study in Scarlet',
    author: 'Arthur Conan Doyle',
    language: 'en',
    color: 'violet',
    chapters: placeholderChapters('A Study in Scarlet', 'en', 3, 4),
  },
  {
    id: 'chekhov-stories',
    title: 'Рассказы',
    author: 'Антон Чехов',
    language: 'ru',
    color: 'success',
    chapters: placeholderChapters('Рассказы', 'ru', 3, 4),
  },
]

/** The book with this id, or undefined when the id is not (or no longer) in the list. */
export function findBook(id: string | null | undefined): Book | undefined {
  return BOOKS.find((book) => book.id === id)
}
