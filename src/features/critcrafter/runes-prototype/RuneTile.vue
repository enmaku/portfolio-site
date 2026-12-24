<script setup>
// PROTOTYPE (#673). One rune slot as a tile: filled (name and what it does), empty (dashed, "+ add"), or struck through
// (dormant, outranked, set aside by ABP). A filled tile's menu goes in the default slot.
defineProps({ title: { type: String, default: '' }, sub: { type: String, default: '' }, empty: Boolean, struck: Boolean, note: { type: String, default: '' }, color: { type: String, default: 'deep-purple' }, icon: { type: String, default: '' } })
</script>
<template>
  <div class="rn-tile cursor-pointer" :class="[empty ? 'rn-tile--empty' : 'rn-tile--' + color, struck ? 'rn-tile--struck' : '']" tabindex="0">
    <div class="row items-center no-wrap"><q-icon v-if="icon" :name="icon" size="16px" class="q-mr-xs" /><span class="text-weight-medium ellipsis" :class="{ 'ep-struck': struck }">{{ title }}</span></div>
    <div v-if="sub" class="text-caption text-grey-5 ellipsis">{{ sub }}</div>
    <div v-if="note" class="text-caption text-amber-4">{{ note }}</div>
    <slot />
  </div>
</template>
<style scoped>
.rn-tile { border-radius: 8px; padding: 8px 10px; min-height: 58px; border: 1px solid rgba(255,255,255,.14); background: rgba(255,255,255,.03); outline: none; }
.rn-tile:hover, .rn-tile:focus-visible { border-color: rgba(255,255,255,.4); }
.rn-tile--empty { border-style: dashed; color: #9e9e9e; display: flex; flex-direction: column; justify-content: center; }
.rn-tile--deep-purple { border-color: rgba(149,117,205,.55); background: rgba(126,87,194,.14); }
.rn-tile--blue-grey { border-color: rgba(144,164,174,.5); background: rgba(96,125,139,.16); }
.rn-tile--teal { border-color: rgba(77,182,172,.5); background: rgba(0,150,136,.12); }
.rn-tile--struck { opacity: .6; background: transparent; border-style: dotted; }
</style>
