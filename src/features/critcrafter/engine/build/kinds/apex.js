// The attribute apex of Automatic Bonus Progression: one modifier goes up by 1, or to +4 if that is more (GM Core p. 83).
import { ATTRIBUTES, ATTRIBUTE_LABEL } from '../../text/labels.js'

export default {
  store: (v) => v || undefined,
  text: ({ value }) => ATTRIBUTE_LABEL[value] || '',
  filled: ({ value }) => !!value,
  choice: () => ({ count: 1, options: ATTRIBUTES.map((id) => ({ id, name: ATTRIBUTE_LABEL[id], why: '' })) }),
}
