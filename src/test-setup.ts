class RO { observe() {} unobserve() {} disconnect() {} }
(globalThis as any).ResizeObserver = RO;
(window as any).scrollTo = () => {};
Element.prototype.scrollIntoView = function () {};
