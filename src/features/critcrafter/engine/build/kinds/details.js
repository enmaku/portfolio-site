export default {
  store: (v) => v,
  text: ({ build }) => build.character.name,
  filled: ({ build }) => !!build.character.name,
  choice: () => ({}),
}
