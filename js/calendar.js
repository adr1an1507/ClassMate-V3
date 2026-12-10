
(function () {
    "use strict";

    const readSession = (storage) => storage.getItem("classmate-session");
    const STORAGE_KEY = "classmate-events-" + (readSession(sessionStorage) || readSession(localStorage));
    const CATEGORIES = { class: "Class Schedule", task: "Academic Task", deadline: "Deadline" };

    const byId = (id) => document.getElementById(id);
    const grid = byId("calendarGrid");
    const monthTitle = byId("calendar-month");
    const upcomingList = byId("upcomingEvents");
    const dialog = byId("eventDialog");
    const form = byId("eventForm");
    const formError = byId("eventFormError");

    let events = loadEvents();
    let viewDate = new Date();
    let selectedDate = toKey(new Date());

    // Local date as YYYY-MM-DD, the same format a date input uses.
    function toKey(date) {
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${date.getFullYear()}-${month}-${day}`;
    }

    function loadEvents() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
            return Array.isArray(saved) ? saved : [];
        } catch (error) {
            return [];
        }
    }

    function saveEvents() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
        } catch (error) {
            // Storage is blocked: events last only until the page is closed.
        }
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    }

    function sortedEvents() {
        return [...events].sort((a, b) =>
            (a.date + a.start).localeCompare(b.date + b.start));
    }

    function renderCalendar() {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const firstWeekday = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
        const todayKey = toKey(new Date());
        const ordered = sortedEvents();

        monthTitle.textContent = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
        grid.querySelectorAll(".calendar-day").forEach((cell) => cell.remove());

        for (let i = 0; i < cellCount; i++) {
            const date = new Date(year, month, i - firstWeekday + 1);
            const key = toKey(date);
            const cell = createElement("div", "calendar-day");
            cell.setAttribute("role", "gridcell");
            if (date.getMonth() !== month) cell.classList.add("other-month");
            if (key === todayKey) cell.classList.add("today");
            if (key === selectedDate) cell.classList.add("selected");

            const button = createElement("button", "calendar-day-button");
            button.type = "button";
            button.dataset.date = key;
            button.setAttribute("aria-label", date.toLocaleDateString("en-US", { dateStyle: "full" }));
            button.appendChild(createElement("span", "calendar-day-number", String(date.getDate())));
            cell.appendChild(button);

            ordered.filter((item) => item.date === key).forEach((item) => {
                const chip = createElement("span", `calendar-event ${item.category}-event`, item.title);
                chip.title = `${item.start}-${item.end} ${item.title}`;
                cell.appendChild(chip);
            });
            grid.appendChild(cell);
        }
    }

    function renderUpcoming() {
        const now = new Date();
        const todayKey = toKey(now);
        const time = now.toTimeString().slice(0, 5);
        const upcoming = sortedEvents()
            .filter((item) => item.date > todayKey || (item.date === todayKey && item.end >= time))
            .slice(0, 5);

        upcomingList.textContent = "";
        if (upcoming.length === 0) {
            upcomingList.appendChild(createElement("p", "empty-state",
                "No upcoming events. Select a date or add an event to manage your schedule."));
            return;
        }

        upcoming.forEach((item) => {
            const date = new Date(`${item.date}T00:00`);
            const row = createElement("article", "upcoming-event-item");

            const badge = createElement("div", "event-date-badge");
            badge.appendChild(createElement("strong", "", String(date.getDate())));
            badge.appendChild(createElement("span", "", date.toLocaleDateString("en-US", { month: "short" })));

            const details = createElement("div", "upcoming-event-details");
            details.appendChild(createElement("h3", "", item.title));
            details.appendChild(createElement("p", "", `${item.start} to ${item.end}`));
            if (item.description) details.appendChild(createElement("p", "", item.description));
            details.appendChild(createElement("span",
                `event-category-label ${item.category}-event`, CATEGORIES[item.category]));

            const remove = createElement("button", "calendar-button", "Delete");
            remove.type = "button";
            remove.setAttribute("aria-label", `Delete ${item.title}`);
            remove.addEventListener("click", () => {
                events = events.filter((other) => other.id !== item.id);
                saveEvents();
                render();
            });

            row.append(badge, details, remove);
            upcomingList.appendChild(row);
        });
    }

    function render() {
        renderCalendar();
        renderUpcoming();
    }

    function changeMonth(step) {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + step, 1);
        renderCalendar();
    }

    byId("prevMonth").addEventListener("click", () => changeMonth(-1));
    byId("nextMonth").addEventListener("click", () => changeMonth(1));
    byId("todayBtn").addEventListener("click", () => {
        viewDate = new Date();
        selectedDate = toKey(viewDate);
        renderCalendar();
    });

    grid.addEventListener("click", (event) => {
        const cell = event.target.closest(".calendar-day");
        if (!cell) return;
        selectedDate = cell.querySelector(".calendar-day-button").dataset.date;
        renderCalendar();
        grid.querySelector(`[data-date="${selectedDate}"]`).focus();
    });

    byId("addEventBtn").addEventListener("click", () => {
        form.reset();
        formError.textContent = "";
        byId("eventDate").value = selectedDate;
        dialog.showModal();
    });

    byId("closeDialogBtn").addEventListener("click", () => dialog.close());
    byId("cancelEventBtn").addEventListener("click", () => dialog.close());

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const item = {
            id: Date.now().toString(),
            title: byId("eventTitle").value.trim(),
            date: byId("eventDate").value,
            start: byId("eventStart").value,
            end: byId("eventEnd").value,
            category: byId("eventCategory").value,
            description: byId("eventDescription").value.trim()
        };

        if (!item.title) {
            formError.textContent = "Please enter an event title.";
            return;
        }
        if (item.end <= item.start) {
            formError.textContent = "End time must be later than start time.";
            return;
        }

        events.push(item);
        saveEvents();
        selectedDate = item.date;
        viewDate = new Date(`${item.date}T00:00`);
        dialog.close();
        render();
    });

    render();
})();
