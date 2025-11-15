/**
 * Searches all custom elements in the page for a 'debug' attribute.
 * For each element it finds, it attempts to log all variables used in each *PUBLIC* method used by the custom element.
 */

(function() {
  'use strict';

  // --- START: MODIFICATION ---
  // Create an ignore list for properties we should not wrap.
  // This includes standard lifecycle callbacks and known library methods.
  const IGNORE_PROPS = [
    'constructor',
    'connectedCallback',
    'disconnectedCallback',
    'adoptedCallback',
    'attributeChangedCallback',
    // Add any other known library properties here if needed.
    // 'elemAttr' is likely a getter, so we'll filter it another way,
    // but this is good practice.
  ];
  // --- END: MODIFICATION ---

  const getCustomElements = () => {
    return Array.from(document.querySelectorAll('*')).filter(el => el.tagName.includes('-'));
  };

  // ... (getVariablesFromMethod function remains the same) ...

  const customElements = getCustomElements();

  customElements.forEach(element => {
    if (element.hasAttribute('debug')) {
      const elementPrototype = Object.getPrototypeOf(element);

      // --- START: MODIFICATION ---
      // Get the property descriptor to check if it's a getter/setter
      const propertyDescriptors = Object.getOwnPropertyDescriptors(elementPrototype);

      const methodNames = Object.keys(propertyDescriptors).filter(prop => {
        // Condition 1: Must not be in our ignore list
        const isIgnored = IGNORE_PROPS.includes(prop);

        // Condition 2: The property must have a `value` and that value must be a function.
        // This is the key change: it automatically excludes getters and setters,
        // which do not have a `value` property in their descriptor.
        const isMethod = propertyDescriptors[prop].value && typeof propertyDescriptors[prop].value === 'function';

        return !isIgnored && isMethod;
      });
      // --- END: MODIFICATION ---

      console.log(`%c[DEBUG] Initializing method logging for <${element.tagName.toLowerCase()}>`, 'color: blue; font-weight: bold;');
      console.log('[DEBUG] Found methods to wrap:', methodNames);

      methodNames.forEach(methodName => {
        const originalMethod = element[methodName];
        if (typeof originalMethod !== 'function') return;

        element[methodName] = function(...args) {
          console.groupCollapsed(`%c<${element.tagName.toLowerCase()}>.%c${methodName}()`, 'color: green; font-weight: bold;', 'color: purple;');
          // ... (rest of the logging logic)
          console.groupEnd();
          return originalMethod.apply(this, args);
        };
      });
    }
  });

})();
