// Feature flags. This list is the only one. To add a flag, add 1 entry and mark the parts it hides with
// data-flag="yourKey", or check it with FeatureFlags.isEnabled('yourKey'). The admin page (/admin/) lists it by itself.
//
// flags.saved.js holds what the admin page saved. It loads first, and both run before the page is drawn, so a part
// that is off never shows for a moment. When that file is missing, the defaults count.
(function () {
  const LIST = [
    { key: 'albumKerala', label: 'Kerala', group: 'Albums', default: true, description: 'The Kerala album, on the home page, in the changing photo and as a page. With boats, jeeps and people.' },
    { key: 'albumBirds', label: 'Birds', group: 'Albums', default: true, description: 'The Birds album, on the home page, in the changing photo and as a page.' },
    { key: 'albumAndaman', label: 'Andaman', group: 'Albums', default: true, description: 'The Andaman album, on the home page, in the changing photo and as a page.' },
    { key: 'albumDiwali', label: 'Diwali', group: 'Albums', default: true, description: 'The Diwali album, on the home page, in the changing photo and as a page.' },
    { key: 'albumLandscape', label: 'Landscape', group: 'Albums', default: true, description: 'The Landscape album, on the home page, in the changing photo and as a page.' },
    { key: 'albumGoa', label: 'Goa', group: 'Albums', default: true, description: 'The Goa album, on the home page, in the changing photo and as a page. With churches, coast and streets.' },
    { key: 'heroRotator', label: 'Changing photo', group: 'Home page', default: true, description: 'The large photo changes every 7 seconds, and on a click.' },
    { key: 'lightbox', label: 'Full screen photos', group: 'Album pages', default: true, description: 'A click on a photo opens it full screen.' },
    { key: 'pageArrows', label: 'Page arrows', group: 'Album pages', default: true, description: 'The 2 arrow buttons that turn the pages. Scrolling always works.' },
  ];

  const saved = window.SAVED_FLAGS || {};
  const values = {};
  LIST.forEach(({ key, default: fallback }) => {
    values[key] = typeof saved[key] === 'boolean' ? saved[key] : fallback;
  });
  const isEnabled = (key) => values[key] !== false;
  window.FeatureFlags = { LIST, isEnabled };

  // 'kerala' and 'kerala-boats' both belong to albumKerala
  const albumKey = (id) => {
    const name = id.split('-')[0];
    return `album${name[0].toUpperCase()}${name.slice(1)}`;
  };
  window.FeatureFlags.isAlbumEnabled = (id) => isEnabled(albumKey(id));

  // The page of an album that is off goes to the home page
  const page = window.location.pathname.match(/\/assets\/pages\/([a-z-]+)/);
  if (page && !isEnabled(albumKey(page[1]))) window.location.replace('../../index.html');

  const hidden = LIST.filter(({ key }) => !isEnabled(key)).map(({ key }) => `[data-flag="${key}"]`);
  const albums = LIST.filter(({ group }) => group === 'Albums');
  if (!albums.some(({ key }) => isEnabled(key))) hidden.push('#albums', '.menu a[href="#albums"]');
  // The first large photo is in the page itself. hero.js puts another one in its place.
  if (!isEnabled('albumAndaman')) hidden.push('.hero-rotator img[src*="Photos/Andaman/"]');
  const style = document.createElement('style');
  style.textContent = hidden.map((part) => `${part} { display: none !important; }`).join('\n');
  if (style.textContent) document.head.append(style);
})();
