import ATestRunner from './ATestrunner.min.js';
import ATabset from '../src/a-tabset.js';

// Ensure the custom element is defined before running tests
if (!customElements.get('a-tabset')) {
  customElements.define('a-tabset', ATabset);
}

const runner = new ATestRunner(import.meta.url);

const {
  info,
  group,
  test,
  spyOn,
  throws,
  wait,
  when
} = runner;

/**
 * Helper function to create and append the test fixture.
 * @returns {ATabset} The created a-tabset element.
 */
function setup() {
  const tabset = document.createElement('a-tabset');
  tabset.innerHTML = `
    <h3 slot="title">Tab 1</h3>
    <div slot="content">Content for Tab 1</div>
    <h3 slot="title">Tab 2</h3>
    <div slot="content" data-src="/tests/mock-data.html">Lazy Content</div>
    <h3 slot="title">Tab 3</h3>
    <div slot="content">Content for Tab 3</div>
  `;
  return document.body.appendChild(tabset);
};

/**
 * Helper function to clean up the fixture after each test.
 */
function teardown(tabset) {
  if (tabset) tabset.remove();
  return null;
};


info("ATabset Custom Element");

group("Initialization and Rendering", () => {

  // Setup the fixture once for this group
  const tabset = setup();
  const shadowRoot = tabset.shadowRoot;
  const tabs = Array.from(tabset.querySelectorAll('[slot="title"]'));
  const contents = Array.from(tabset.querySelectorAll('[slot="content"]'));

  test("should create a shadow root", shadowRoot instanceof ShadowRoot, true);
  test("should have a default active tab of 1", tabset.active, 1);
  test("first tab should have the 'active' class", tabs[0].classList.contains('active'), true);
  test("first tab should be selected via ARIA", tabs[0].getAttribute('aria-selected'), 'true');
  test("first content panel should have the 'active' class", contents[0].classList.contains('active'), true);
  test("other tabs and contents should not be active",
    () => !tabs[1].classList.contains('active') && !contents[1].classList.contains('active'),
    true
  );

  test("should assign correct ARIA roles",
    () => {
      const tablist = shadowRoot.querySelector('[role="tablist"]');
      const allTabsHaveRole = tabs.every(t => t.getAttribute('role') === 'tab');
      const allContentsHaveRole = contents.every(c => c.getAttribute('role') === 'tabpanel');
      return !!tablist && allTabsHaveRole && allContentsHaveRole;
    },
    true
  );

  // Teardown after the group
  teardown(tabset);
});

group("Attribute and Property Management", () => {
  // Run setup and teardown for each test in this group

  test("should update active tab when 'active' attribute is changed", async () => {
    const tabset = setup();
    tabset.setAttribute('active', '3');
    await when(() => tabset.active === 3);
    teardown(tabset);
    return tabset.active === 3 && tabset.querySelectorAll('[slot="title"]')[2].classList.contains('active');
  }, true);


  test("should update active tab when 'active' property is set", async () => {
    const tabset = setup();
    tabset.active = 2;
    await when(() => tabset.querySelectorAll('[slot="title"]')[1].classList.contains('active'));
    teardown(tabset);
    return tabset.getAttribute('active') === '2' && tabset.querySelectorAll('[slot="title"]')[1].classList.contains('active');
  }, true);


  test("should default to tab 1 if 'active' attribute is out of bounds", async () => {
    const tabset = setup();
    const originalConsoleError = console.error;
    console.warn = () => {};
    tabset.setAttribute('active', '99');
    await wait(10);
    teardown(tabset);
    console.warn = originalConsoleError;
    return tabset.active === 1;
  }, true);

  test("should update alignment when 'align' attribute is changed", async () => {
    const tabset = setup();
    tabset.setAttribute('align', 'column');
    await wait(10);
    const wrapper = tabset.shadowRoot.querySelector('section');
    teardown(tabset);
    return wrapper.classList.contains('tabset-column');
  }, true);

  test("should update justification when 'justify' property is set", async () => {
    const tabset = setup();
    tabset.justify = 'center';
    await wait(10);
    teardown(tabset);
    return tabset.style.getPropertyValue('--justify') === 'center';
  }, true);

  test("should handle 'stretch' justification correctly", async () => {
    let tabset = setup();
    tabset.justify = 'stretch';
    await wait(10);
    const firstTab = tabset.querySelector('[slot="title"]');
    const hasNoJustifyProp = !tabset.style.getPropertyValue('--justify');
    tabset = teardown(tabset);
    return hasNoJustifyProp && firstTab.classList.contains('tabset-flex1');
  }, true);

});

group("User Interaction", () => {

  test("should switch to tab on click", async () => {
    const tabset = setup();
    const tabs = tabset.querySelectorAll(':scope > [slot="title"]');
    tabs[2].click();
    teardown(tabset);
    return await when(() => tabs[2].classList.contains('active'));
  }, true);

  test("should navigate with ArrowRight key", async () => {
    const tabset = setup();
    const tabsContainer = tabset.shadowRoot.querySelector('#tabs');
    const tabs = tabset.querySelectorAll(':scope > [slot="title"]');
    tabs[0].focus();
    await wait(10);
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const verdict = tabset.active === 2;
    teardown(tabset);
    return verdict;
  }, true);

  test("should wrap navigation with ArrowRight from last to first", async () => {
    const tabset = setup();
    const tabs = tabset.querySelectorAll(':scope > [slot="title"]');
    const tabsContainer = tabset.shadowRoot.querySelector('#tabs');
    tabset.active = 3;
    await wait(10);
    tabs[2].focus();
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await wait(10);
    const verdict = tabset.active === 1;
    teardown(tabset);
    return verdict;
  }, true);

  test("should navigate with ArrowLeft key", async () => {
    const tabset = setup();
    const tabs = tabset.querySelectorAll(':scope > [slot="title"]');
    const tabsContainer = tabset.shadowRoot.querySelector('#tabs');
    tabset.active = 2;
    await wait(10);
    tabs[1].focus();
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await wait(10);
    const verdict = tabset.active === 1;
    teardown(tabset);
    return verdict;
  }, true);

  test("should navigate to last tab with End key", async () => {
    const tabset = setup();
    const tabs = tabset.querySelectorAll(':scope > [slot="title"]');
    const tabsContainer = tabset.shadowRoot.querySelector('#tabs');
    tabs[0].focus();
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await wait(10);
    const verdict = tabset.active === 3;
    teardown(tabset);
    return verdict;
  }, true);

});

  group("Async Data Fetching", () => {

    runner.handleError = teardown;

    test("should fetch data when a tab with data-src is activated", async () => {
      let verdict = false;
      let tabset = setup();
      let contentPanel = tabset.querySelectorAll('[slot="content"]')[1];
      let calledUrl;
      const originalFetch = window.fetch;

      try {
        window.fetch = (url) => {
          calledUrl = url;
          return Promise.resolve(new Response('<div>Mock Content</div>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' }
          }));
        };

        tabset.active = 2;
        await when(() => contentPanel.textContent.includes('Mock Content'), 500);
        const urlIsCorrect = calledUrl === '/tests/mock-data.html';
        const contentIsSet = contentPanel.textContent.includes('Mock Content');
        verdict = urlIsCorrect && contentIsSet;
      } finally {
        window.fetch = originalFetch;
        teardown(tabset);
      }

      return verdict;
    }, true);


    test("should use cache on second activation and not fetch again", async () => {
      let tabset = setup();
      let contentPanel = tabset.querySelectorAll('[slot="content"]')[1];
      const originalFetch = window.fetch;
      let fetchCallCount = 0;

      try {
        window.fetch = () => {
          fetchCallCount++;
          return Promise.resolve(new Response('<div>Mock Content</div>', { status: 200 }));
        };

        // First activation - this should trigger the fetch
        tabset.active = 2;
        await when(() => contentPanel.textContent.includes('Mock Content'), 500);

        // Switch away
        tabset.active = 1;
        await wait(20);

        // Second activation - this should use the cache
        tabset.active = 2;
        await wait(20);

        const callCountIsOne = fetchCallCount === 1;
        return callCountIsOne;
      } finally {
        window.fetch = originalFetch;
        teardown(tabset);
      }
    }, true);

    test("should display an error message on failed fetch", async () => {
      let verdict = false;
      let tabset = setup();
      let contentPanel = tabset.querySelectorAll('[slot="content"]')[1];
      const originalFetch = window.fetch;
      const originalConsoleError = console.error;

      try {
        window.fetch = () => {
          return Promise.reject(new Error('Network failure'));
        };
        console.error = () => {};
        tabset.active = 2;
        verdict = await when(() => contentPanel.textContent.includes('Network failure'), 500);
      } finally {
        window.fetch = originalFetch;
        console.error = originalConsoleError;
        teardown(tabset);
      }

      return verdict;
    },
      true
    );
  });

runner.run();
