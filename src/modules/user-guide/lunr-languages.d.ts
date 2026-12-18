declare module 'lunr-languages/lunr.stemmer.support' {
  import type lunr from 'lunr';
  export default function install(library: typeof lunr): void;
}

declare module 'lunr-languages/lunr.ru' {
  import type lunr from 'lunr';
  export default function install(library: typeof lunr): void;
}
