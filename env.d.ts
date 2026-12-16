/// <reference types="vite/client" />

declare module '*NrgModel.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent<{
    showcaseMode?: boolean
    phase?: 'intro' | 'peak' | 'settled'
    externalAutoRotate?: boolean
  }>

  export default component
}
