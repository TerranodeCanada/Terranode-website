// Shared by the static templates and controls created after an interaction.
const variants = {
  left: 'arrow', down: 'arrow', up: 'arrow', right: 'arrow',
  back: 'chevron', forward: 'chevron', return: 'out', enter: 'out', redo: 'turn'
};
export function icon(name) {
  return `<svg class="tn-icon i-${name}" aria-hidden="true" focusable="false"><use href="controls.svg#${variants[name] || name}"/></svg>`;
}
