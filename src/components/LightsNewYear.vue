<template>
  <ul class="lightrope" aria-hidden="true">
    <li v-for="n in globeCount" :key="n">
      <span class="lightrope__glow"></span>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useQuasar } from 'quasar';

// Шаг лампочки: ширина 12px + поля по 20px. Лишние лампочки за краем экрана
// не видны, но их анимация всё равно тикает — рисуем ровно по ширине окна.
const GLOBE_STEP = 52;

const $q = useQuasar();
const globeCount = computed(() => Math.ceil($q.screen.width / GLOBE_STEP) + 1);
</script>

<style lang="scss" scoped>
$globe-width: 12px;
$globe-height: 28px;
$globe-spacing: 40px;
$globe-spread: 3px;
$light-off-opacity: 0.4;

.lightrope {
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  position: fixed;
  z-index: 101;
  margin: 35px 0 0 0;
  padding: 0;
  pointer-events: none;
  height: 100px;
  width: 100%;

  li {
    --bulb: 136, 255, 132;
    position: relative;
    list-style: none;
    padding: 0;
    width: $globe-width;
    height: $globe-height;
    border-radius: 50%;
    margin: calc($globe-spacing/2);
    display: inline-block;
    // погасшая лампочка; свечение рисует .lightrope__glow поверх
    background: rgba(var(--bulb), $light-off-opacity);

    &:nth-child(2n + 1) {
      --bulb: 84, 115, 255;
    }
    &:nth-child(4n + 1) {
      --bulb: 255, 96, 96;
    }
    &:nth-child(4n + 2) {
      --bulb: 252, 249, 102;
    }

    // цоколь
    &:before {
      content: '';
      position: absolute;
      z-index: 1;
      background: #4e4e4e;
      width: ($globe-width - 2);
      height: calc($globe-height/3);
      border-radius: 3px;
      top: (0 - calc($globe-height/6));
      left: 1px;
    }
    // провод до следующей лампочки
    &:after {
      content: '';
      top: (0 - calc($globe-height/2));
      left: $globe-width - 3;
      position: absolute;
      width: $globe-spacing + 12;
      height: (calc($globe-height/3) * 2);
      border-bottom: solid #4e4e4e 2px;
      border-radius: 50%;
    }
    &:last-child:after {
      content: none;
    }
    &:first-child {
      margin-left: -$globe-spacing;
    }
  }
}

// Мигает только прозрачность слоя со свечением: её анимирует композитор,
// а тень растеризуется один раз. Анимация background/box-shadow
// перерисовывала размытые тени всех лампочек на каждом кадре.
.lightrope__glow {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgb(var(--bulb));
  box-shadow: 0px calc($globe-height/6) $globe-width * 2 $globe-spread
    rgba(var(--bulb), 1);
  animation: lightrope-flash 4s infinite both;

  li:nth-child(2n + 1) > & {
    animation-duration: 2.4s;
  }
  li:nth-child(4n + 1) > &,
  li:nth-child(4n + 2) > & {
    animation-duration: 3.1s;
  }
  li:nth-child(odd) > & {
    animation-duration: 3.8s;
  }
  li:nth-child(3n + 1) > & {
    animation-duration: 3.4s;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

@keyframes lightrope-flash {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0;
  }
}
</style>
