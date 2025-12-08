/**
 * Searches all custom elements in the page for a 'debug' attribute.
 * For each element it finds, it attempts to log arguments and context for *PUBLIC* methods.
 */

(function() {
  'use strict';

  const IGNORE_PROPS = [
    'constructor',
    'connectedCallback',
    'disconnectedCallback',
    'adoptedCallback',
    'attributeChangedCallback',
  ];

  // Helper to extract parameter names from function source
  const getParamNames = (func) => {
    const STRIP_COMMENTS = /((\/\/.*$)|(\/\*[\s\S]*?\*\/))/mg;
    const ARGUMENT_NAMES = /([^\s,]+)/g;
    const fnStr = func.toString().replace(STRIP_COMMENTS, '');
    const result = fnStr.slice(fnStr.indexOf('(') + 1, fnStr.indexOf(')')).match(ARGUMENT_NAMES);
    return result === null ? [] : result;
  };

  const getCustomElements = () => {
    return Array.from(document.querySelectorAll('*')).filter(el => el.tagName.includes('-'));
  };

  const customElements = getCustomElements();

  customElements.forEach(element => {
    if (element.hasAttribute('debug')) {
      const elementPrototype = Object.getPrototypeOf(element);
      const propertyDescriptors = Object.getOwnPropertyDescriptors(elementPrototype);

      const methodNames = Object.keys(propertyDescriptors).filter(prop => {
        const isIgnored = IGNORE_PROPS.includes(prop);
        const isMethod = propertyDescriptors[prop].value && typeof propertyDescriptors[prop].value === 'function';
        return !isIgnored && isMethod;
      });

      console.log(`%c[DEBUGGING] <${element.tagName.toLowerCase()}>`, 'color: blue; font-weight: bold;');
      console.log('[DEBUG] Found methods:', methodNames);

      methodNames.forEach(methodName => {
        const originalMethod = element[methodName];
        if (typeof originalMethod !== 'function') return;

        // Parse parameter names once during setup
        const paramNames = getParamNames(originalMethod);

        element[methodName] = function(...args) {
          console.groupCollapsed(`%c<${element.tagName.toLowerCase()}>.%c${methodName}()`, 'color: green; font-weight: bold;', 'color: purple;');

          // 1. Log Arguments mapped to names
          const argsMap = args.reduce((acc, curr, i) => {
            acc[paramNames[i] || `arg${i}`] = curr;
            return acc;
          }, {});
          console.log('%cArguments:', 'font-weight:bold; color:#d35400', argsMap);

          // 2. Log Current Context State
          console.log('%cCurrent Context (this):', 'font-weight:bold; color:#2980b9', this);

          // 3. Stack Trace (optional, good for debugging)
          console.trace('Call Stack');

          console.groupEnd();

          return originalMethod.apply(this, args);
        };
      });
    }
  });

})();
