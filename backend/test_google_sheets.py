
import traceback

from app.services.google_sheets_service import get_worksheet

try:
    spreadsheet, worksheet = get_worksheet()

    print("GOOGLE SHEETS CONNECTED!")
    print("Spreadsheet:", spreadsheet.title)
    print("Worksheet:", worksheet.title)

except Exception as error:
    print("\nCONNECTION FAILED")
    print("Error type:", type(error).__name__)
    print("Error details:", repr(error))
    print("\nFull traceback:")
    traceback.print_exc()
