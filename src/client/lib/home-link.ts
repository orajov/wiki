import { html, type SafeHtml } from "./html.ts";

/** Planet icon: Tabler Icons, MIT license. */
export function homeLinkHtml(href: string, label: string): SafeHtml {
  return html`<a href="${href}" class="wiki-top-home wiki-top-home--planet" aria-label="${label}" title="${label}"
    ><span class="wiki-top-home-icon" aria-hidden="true"
      ><svg
        class="wiki-top-planet-svg"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="32"
        height="32"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        focusable="false"
      >
        <path
          d="M18.816 13.58c2.292 2.138 3.546 4 3.092 4.9c-.745 1.46 -5.783 -.259 -11.255 -3.838c-5.47 -3.579 -9.304 -7.664 -8.56 -9.123c.464 -.91 2.926 -.444 5.803 .805"
        />
        <path d="M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" /></svg></span
  ></a>`;
}
