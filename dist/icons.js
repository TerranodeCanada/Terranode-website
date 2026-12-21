// Shared by the static templates and controls created after an interaction.
const variants = {
  left: 'arrow', right: 'arrow',
  back: 'chevron', forward: 'chevron', redo: 'turn'
};
export function icon(name) {
  return `<svg class="tn-icon i-${name}" aria-hidden="true" focusable="false"><use href="controls.svg?v=2#${variants[name] || name}"/></svg>`;
}
