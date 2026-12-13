<template>
  <q-icon>
    <svg xmlns="http://www.w3.org/2000/svg" :viewBox="CODE_AQUARIUM_SVG_VIEWBOX" aria-hidden="true" focusable="false">
      <g stroke="currentColor" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path v-for="d in CODE_AQUARIUM_OUTLINE_PATHS" :key="d" :d="d" />
      </g>
      <circle v-for="n in CODE_AQUARIUM_NODES" :key="`${n.cx},${n.cy}`" :cx="n.cx" :cy="n.cy" :r="n.r" fill="currentColor" />
    </svg>
  </q-icon>
</template>

<script setup>
import {
  CODE_AQUARIUM_NODES,
  CODE_AQUARIUM_OUTLINE_PATHS,
  CODE_AQUARIUM_SVG_VIEWBOX,
} from '../icons/codeAquarium.js'
</script>
