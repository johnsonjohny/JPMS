import os
import sqlite3


def main() -> int:
    # One-time data fix:
    # If a review exists for (paper_id, reviewer_id), the invitation was accepted at some point.
    # Older resubmission logic could reset invitation_status back to "pending", which forces
    # reviewers to accept again in the UI. This script repairs those rows.
    db_path = os.path.join(os.path.dirname(__file__), "..", "jpms.db")
    db_path = os.path.abspath(db_path)

    if not os.path.exists(db_path):
        print(f"ERROR: DB not found at: {db_path}")
        return 1

    con = sqlite3.connect(db_path)
    try:
        cur = con.cursor()
        cur.execute(
            """
            UPDATE review_assignments
               SET invitation_status = 'accepted'
             WHERE (invitation_status IS NULL OR trim(lower(invitation_status)) = 'pending')
               AND EXISTS (
                   SELECT 1
                     FROM reviews r
                    WHERE r.paper_id = review_assignments.paper_id
                      AND r.reviewer_id = review_assignments.reviewer_id
               )
            """
        )
        con.commit()
        print(f"Updated rows: {cur.rowcount}")
        return 0
    finally:
        con.close()


if __name__ == "__main__":
    raise SystemExit(main())

