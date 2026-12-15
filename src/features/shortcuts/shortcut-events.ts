/**
 * Messages between the shortcuts and the screens (DB-38). The shortcuts live
 * in the app shell, the screens own their state, so they talk through window
 * events instead of passing props through every layout.
 */

/** Opens a ticket's panel on the screen that is showing. detail: { key: "WRK-12" }. */
export const OPEN_TICKET_EVENT = "daybook:open-ticket";
/** Switches the Calendar to the week. */
export const CALENDAR_WEEK_EVENT = "daybook:calendar-week";
/** Opens the list of shortcuts (the account menu has a button for it). */
export const SHOW_SHORTCUTS_EVENT = "daybook:show-shortcuts";

/** The mark on the quick add box (data-quick-add), so "C" can find it on any screen. */
export const QUICK_ADD_ATTR = "data-quick-add";
/** "?add=1" on Today puts the cursor in the quick add box on arrival. */
export const ADD_PARAM = "add";

export interface OpenTicketDetail {
  key: string;
}
