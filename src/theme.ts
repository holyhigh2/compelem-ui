import { setDefaults } from 'compelem'
import { appearanceStyleSheet, resetStyleSheet } from './css/styleSheets'

setDefaults({
  css: [resetStyleSheet, appearanceStyleSheet]
})
