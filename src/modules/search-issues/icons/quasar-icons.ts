// Material Icons paths from the source app's @quasar/extras bundle.
// Radio paths come from Quasar's QRadio component.
const radioBorder = 'M12,22a10,10 0 0 1 -10,-10a10,10 0 0 1 10,-10a10,10 0 0 1 10,10a10,10 0 0 1 -10,10m0,-22a12,12 0 0 0 -12,12a12,12 0 0 0 12,12a12,12 0 0 0 12,-12a12,12 0 0 0 -12,-12';
const radioDot = 'M12,6a6,6 0 0 0 -6,6a6,6 0 0 0 6,6a6,6 0 0 0 6,-6a6,6 0 0 0 -6,-6';

export const quasarIcons = {
  arrowDownward: [
    'M20 12l-1.41-1.41L13 16.17V4h-2v12.17l-5.58-5.59L4 12l8 8 8-8z',
  ],
  arrowDropDown: [
    'M7 10l5 5 5-5z',
  ],
  arrowUpward: [
    'M4 12l1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8-8 8z',
  ],
  cancel: [
    'M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z',
  ],
  checked: [
    'M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  ],
  unchecked: [
    'M19 5v14H5V5h14m0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
  ],
  chevronLeft: [
    'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  ],
  chevronRight: [
    'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  ],
  dragIndicator: [
    'M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  ],
  event: [
    'M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z',
  ],
  expandLess: [
    'M12 8l-6 6 1.41 1.41L12 10.83l4.59 4.58L18 14z',
  ],
  expandMore: [
    'M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z',
  ],
  indeterminate: [
    'M19,3H5C3.9,3,3,3.9,3,5v14c0,1.1,0.9,2,2,2h14c1.1,0,2-0.9,2-2V5C21,3.9,20.1,3,19,3z M17,13H7v-2h10V13z',
  ],
  keyboardArrowDown: [
    'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z',
  ],
  keyboardArrowLeft: [
    'M15.41 16.59L10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z',
  ],
  keyboardArrowRight: [
    'M8.59 16.59L13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z',
  ],
  today: [
    'M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z',
  ],
  radioUnchecked: [radioBorder],
  radioChecked: [radioBorder, radioDot],
};

export const searchCheckboxIcons = {
  trueIcon: quasarIcons.checked,
  falseIcon: quasarIcons.unchecked,
  indeterminateIcon: quasarIcons.indeterminate,
};

export const searchFieldIcons = {
  clearIcon: quasarIcons.cancel,
  menuIcon: quasarIcons.arrowDropDown,
};
