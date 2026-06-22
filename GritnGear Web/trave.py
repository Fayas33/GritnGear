"""
TripNest - Console Travel Booking App
Works without tkinter.
"""

DESTINATIONS = {
    1: ("Paris", 45000),
    2: ("Dubai", 35000),
    3: ("Maldives", 60000),
    4: ("Singapore", 40000),
}


def display_destinations():
    print("\n=== Available Destinations ===")
    for key, (place, price) in DESTINATIONS.items():
        print(f"{key}. {place} - ₹{price:,}")


def book_trip(choice):
    if choice not in DESTINATIONS:
        return "Invalid destination selected."

    place, price = DESTINATIONS[choice]
    return (
        f"\nBooking Confirmed!\n"
        f"Destination: {place}\n"
        f"Price: ₹{price:,}\n"
    )


def search_destination(keyword):
    keyword = keyword.lower()
    results = []

    for place, price in DESTINATIONS.values():
        if keyword in place.lower():
            results.append((place, price))

    return results


def main():
    print("=================================")
    print("      TripNest Travel Booking")
    print("=================================")

    while True:
        print("\n1. View Destinations")
        print("2. Search Destination")
        print("3. Book Trip")
        print("4. Exit")

        choice = input("Enter choice: ").strip()

        if choice == "1":
            display_destinations()

        elif choice == "2":
            keyword = input("Search: ")
            results = search_destination(keyword)

            if results:
                print("\nResults:")
                for place, price in results:
                    print(f"{place} - ₹{price:,}")
            else:
                print("No destinations found.")

        elif choice == "3":
            display_destinations()

            try:
                destination = int(input("Select destination number: "))
                print(book_trip(destination))
            except ValueError:
                print("Please enter a valid number.")

        elif choice == "4":
            print("Thank you for using TripNest!")
            break

        else:
            print("Invalid choice.")


# Basic tests
def test_book_trip():
    assert "Paris" in book_trip(1)
    assert "Invalid" in book_trip(99)


def test_search_destination():
    assert len(search_destination("Paris")) == 1
    assert len(search_destination("xyz")) == 0


if __name__ == "__main__":
    test_book_trip()
    test_search_destination()
    main()