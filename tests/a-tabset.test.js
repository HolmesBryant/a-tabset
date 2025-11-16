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

/*group("Initialization and Rendering", () => {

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
});*/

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
    tabset.setAttribute('active', '99');
    await wait(10);
    teardown(tabset);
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
    // tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    // teardown(tabset);
    // return wait(() => tabset.active === 2)
  }, true);

  /*test("should wrap navigation with ArrowRight from last to first", async () => {
    tabset.active = 3;
    await wait(10);
    tabs[2].focus();
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await wait(10);
    return tabset.active === 1;
  }, true);*/

  /*test("should navigate with ArrowLeft key", async () => {
    tabset.active = 2;
    await wait(10);
    tabs[1].focus();
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await wait(10);
    return tabset.active === 1;
  }, true);*/

  /*test("should navigate to last tab with End key", async () => {
    tabs[0].focus();
    tabsContainer.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await wait(10);
    return tabset.active === 3;
  }, true);*/

});

  /*group("Async Data Fetching", () => {
    let tabset;
    let contentPanel;
    let fetchSpy;

    runner.handleError = (error, options) => {
        setup();
        tabset = document.getElementById('test-tabset');
        contentPanel = tabset.querySelectorAll('[slot="content"]')[1];
    };

    runner.handleError = teardown;

    test("should fetch data when a tab with data-src is activated", async () => {
      // Spy on the global fetch function
      fetchSpy = spyOn(window, 'fetch');
      window.fetch.and = Promise.resolve(new Response('<div>Mock Content</div>', { status: 200 }));

      tabset.active = 2; // Activate the tab with data-src
      await when(() => fetchSpy.callCount > 0, 500); // Wait until fetch is called

      const wasCalled = fetchSpy.callCount === 1;
      const urlCalled = fetchSpy.calls[0][0] === '/mock/data.html';

      // Since Sanitizer API might not be available, we check textContent as a fallback
      await when(() => contentPanel.textContent.includes('Mock Content'), 500);
      const contentIsSet = contentPanel.textContent.includes('Mock Content');

      fetchSpy.restore();
      return wasCalled && urlCalled && contentIsSet;
    }, true);

    test("should use cache on second activation and not fetch again", async () => {
        fetchSpy = spyOn(window, 'fetch');
        window.fetch.and = Promise.resolve(new Response('<div>Mock Content</div>', { status: 200 }));

        // First activation
        tabset.active = 2;
        await when(() => fetchSpy.callCount === 1, 500);

        // Switch away
        tabset.active = 1;
        await wait(20);

        // Second activation
        tabset.active = 2;
        await wait(20);

        // Fetch should NOT have been called again
        const callCountIsOne = fetchSpy.callCount === 1;

        fetchSpy.restore();
        return callCountIsOne;
    }, true);

    test("should display an error message on failed fetch", async () => {
        fetchSpy = spyOn(window, 'fetch');
        window.fetch.and = Promise.reject(new Error('Network failure'));

        tabset.active = 2;

        await when(() => contentPanel.textContent.includes('Failed to load content'), 500);
        const hasErrorMsg = contentPanel.textContent.includes('Failed to load content');

        fetchSpy.restore();
        return hasErrorMsg;
    }, true);
  });*/

runner.run();
