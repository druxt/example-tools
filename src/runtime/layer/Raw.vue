<!-- What Drupal answers: the request, how it went, and the JSON as a tree. It
     asks as it opens, with GET, through the site's own Druxt client. -->
<template>
  <div class="druxt-example-raw" :class="{ 'is-wide': wide }">
    <p v-if="!address" class="druxt-example-raw__message">
      {{ t('elsewhere') }}
    </p>
    <template v-else>
      <dl class="druxt-example-raw__request">
        <div>
          <dt>GET</dt>
          <dd>{{ address.path }}</dd>
        </div>
        <template v-for="([name, value], index) in address.query">
          <dt :key="`${index}-name`">{{ name }}</dt>
          <dd :key="`${index}-value`">{{ value }}</dd>
        </template>
      </dl>

      <div class="druxt-example-raw__status">
        <p role="status">
          <template v-if="busy">{{ t('asking') }}</template>
          <template v-else>
            <strong v-if="result.status" :class="{ 'is-bad': !result.ok }"
              >{{ result.status }} {{ result.reason }}</strong
            >
            <span>{{ result.ms }} ms</span>
            <span v-if="result.size">{{ result.size }}</span>
          </template>
        </p>
        <button
          class="druxt-example-action"
          type="button"
          :aria-label="t('run')"
          :aria-disabled="busy ? 'true' : null"
          @click="run"
        >
          <DruxtExampleIcon name="run" />
          <span class="druxt-example-raw__word">{{ t('run') }}</span>
        </button>
        <button
          class="druxt-example-action"
          type="button"
          :aria-label="t('copyAnswer')"
          :aria-disabled="!busy && result.data ? null : 'true'"
          @click="copy"
        >
          <DruxtExampleIcon :name="copied ? 'tick' : 'copy'" />
          <span class="druxt-example-raw__word">{{ t(copied || 'copy') }}</span>
        </button>
        <a
          v-if="!busy && result.canOpen"
          class="druxt-example-action"
          :href="address.href"
          :aria-label="t('openAnswer')"
          target="_blank"
          rel="noopener noreferrer"
        >
          <DruxtExampleIcon name="open" />
          <span class="druxt-example-raw__word">{{ t('open') }}</span>
        </a>
      </div>
      <p class="druxt-example-hidden" role="status">
        {{ copied && t(copied === 'copied' ? 'copied' : 'copyFailed') }}
      </p>

      <template v-if="!busy">
        <div v-if="result.message" class="druxt-example-raw__message">
          <p>{{ t(result.message) }}</p>
          <p v-for="(error, index) in result.errors" :key="index">
            {{ error }}
          </p>
        </div>
        <div
          v-if="result.data"
          class="druxt-example-json"
          tabindex="0"
          role="region"
          :aria-label="t('answer')"
        >
          <DruxtExampleJson :key="turn" :value="result.data" :t="t" />
        </div>
      </template>
      <div v-else class="druxt-example-raw__wait" aria-hidden="true">
        {{ t('asking') }}
      </div>
    </template>
  </div>
</template>

<script>
import { addressOf, ask } from '../ask.js'
import { copyText } from '../copy.js'
import DruxtExampleIcon from '../icon.js'
import { word } from '../text.js'
import DruxtExampleJson from './Json.vue'

/** From this width, each value is beside its name and each button has its word. */
const WIDE = 560

export default {
  name: 'DruxtExampleRaw',

  components: { DruxtExampleIcon, DruxtExampleJson },

  props: {
    /** The path to ask for, with its query. */
    path: { type: String, required: true },
  },

  data: () => ({ busy: true, copied: '', result: {}, turn: 0, wide: false }),

  computed: {
    axios: ({ $druxt }) => ($druxt || {}).axios || { defaults: {} },
    address: ({ axios, path }) =>
      addressOf(path, { base: (axios.defaults || {}).baseURL }),
  },

  watch: { path: 'run' },

  mounted() {
    // By the room it has, as a note can be narrow in a wide window. A Nuxt 2
    // site's CSS build breaks a container query, so this measures.
    if (typeof ResizeObserver !== 'undefined') {
      this.sizes = new ResizeObserver(([{ contentRect }]) => {
        this.wide = contentRect.width >= WIDE
      })
      this.sizes.observe(this.$el)
    }
    this.run()
  },

  beforeDestroy() {
    this.turn++
    clearTimeout(this.timer)
    if (this.sizes) this.sizes.disconnect()
  },

  methods: {
    t(key, values) {
      const { $druxtExample: tools } = this
      return tools && tools.t ? tools.t(key, values) : word(key, { values })
    },

    async run() {
      if (!this.address) return
      const turn = ++this.turn
      this.busy = true
      const result = await ask(this.axios, this.address)
      // Another request was made since, or the panel has gone.
      if (turn !== this.turn) return
      this.result = Object.freeze(result)
      this.busy = false
    },

    async copy() {
      // While it asks again, the last answer is another address's.
      if (this.busy || !this.result.data) return
      const text = JSON.stringify(this.result.data, null, 2)
      this.copied = (await copyText(text)) ? 'copied' : 'notCopied'
      clearTimeout(this.timer)
      this.timer = setTimeout(() => (this.copied = ''), 1500)
    },
  },
}
</script>
