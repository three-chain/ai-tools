// postcss.config.js —— 设计稿 360 画板 → vw
// 放置于项目根目录，Vue CLI 3+ / webpack 会自动读取
module.exports = {
  plugins: {
    autoprefixer: {},
    'postcss-px-to-viewport': {
      unitToConvert: 'px',
      viewportWidth: 360,
      unitPrecision: 5,
      // 只转换尺寸类属性：字号/行高/描边保持 px，避免 480 档字过大、1px 线发虚
      propList: [
        'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
        'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
        'top', 'right', 'bottom', 'left', 'inset',
        'gap', 'row-gap', 'column-gap',
        'border-radius', 'flex-basis', 'letter-spacing'
      ],
      viewportUnit: 'vw',
      fontViewportUnit: 'vw',
      selectorBlackList: ['van-', 'vxe-', 'no-vw'],
      minPixelValue: 1,
      mediaQuery: false,          // 必须 false，否则断点里的 px 会被转成 vw
      replace: true,
      exclude: [/node_modules/],  // Vant / vxe-table 自身样式不转换
      landscape: false
    }
  }
}
