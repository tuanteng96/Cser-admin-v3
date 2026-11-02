const { stat } = require('node:fs/promises')
const path = require('node:path')
const { fileURLToPath } = require('node:url')
const postcss = require('postcss')
const autoprefixer = require('autoprefixer')
const sass = require('sass-embedded')

const projectRoot = path.resolve(__dirname, '..')

module.exports = ({
  file = path.join(projectRoot, 'src/_assets/sass/style.react.scss')
} = {}) => {
  let cached
  let pending

  const signatures = files =>
    Promise.all(
      files.map(async file => {
        const info = await stat(file)
        return `${info.mtimeMs}:${info.size}`
      })
    )

  async function styles() {
    if (cached) {
      const current = await signatures(cached.files).catch(() => [])
      if (current.join('|') === cached.signatures.join('|')) return cached
    }
    if (!pending) {
      pending = (async () => {
        const compiled = await sass.compileAsync(file, {
          loadPaths: [path.join(projectRoot, 'node_modules')],
          quietDeps: true,
          style: 'expanded'
        })
        const result = await postcss([autoprefixer()]).process(compiled.css, {
          from: file,
          map: false
        })
        result.root.walkAtRules('charset', node => node.remove())
        const files = compiled.loadedUrls
          .filter(url => url.protocol === 'file:')
          .map(url => fileURLToPath(url))
        cached = {
          root: result.root,
          files,
          signatures: await signatures(files)
        }
        return cached
      })().finally(() => {
        pending = undefined
      })
    }
    return pending
  }

  return {
    postcssPlugin: 'cached-bootstrap-styles',
    async OnceExit(root, { result }) {
      const anchors = []
      root.walkAtRules('bootstrap-styles', node => anchors.push(node))
      if (!anchors.length) return
      const compiled = await styles()
      for (const anchor of anchors)
        anchor.replaceWith(compiled.root.clone().nodes)
      for (const file of compiled.files) {
        result.messages.push({
          type: 'dependency',
          plugin: 'cached-bootstrap-styles',
          file
        })
      }
    }
  }
}
