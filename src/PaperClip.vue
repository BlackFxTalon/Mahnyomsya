<template>
  <svg class="clip" viewBox="0 0 64 144" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="wire" x2="1" y2="0.35">
        <stop stop-color="#29232d" />
        <stop offset=".16" stop-color="#fffcf3" />
        <stop offset=".42" stop-color="#89858a" />
        <stop offset=".7" stop-color="#fff" />
        <stop offset="1" stop-color="#544c49" />
      </linearGradient>
      <path
        id="loop"
        d="M5 42V32a27 27 0 0 1 54 0v86a21 21 0 0 1-42 0V33a14 14 0 0 1 28 0v9"
      />
    </defs>
    <g>
      <use href="#loop" stroke="#413431" stroke-width="8" />
      <use href="#loop" stroke="url(#wire)" stroke-width="6" />
      <use href="#loop" stroke="#fff9ee" stroke-width="1.5" />
    </g>
  </svg>
</template>
