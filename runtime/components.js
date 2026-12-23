export const defineComponent = (name, factory) => {
    customElements.define(name, class extends HTMLElement {
        connectedCallback() {
            factory(this);
        }
    });
};
