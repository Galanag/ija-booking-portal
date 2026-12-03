# How to Deploy Future Updates (Repeatable Workflow)

    Locally in VS Code:
    bash

    cd /home/gal/ija-booking/frontend
    npm run build -- --webpack

    Repackage:
    bash

    cd /home/gal/ija-booking
    zip -r frontend-deploy.zip frontend -x "frontend/node_modules/*" -x "frontend/.next/cache/*"

    Upload to cPanel → extract into /home/ijadeveloperscom/booking.ijadevelopers.com/frontend/

    Move new .next up to root:
    bash

    cd /home/ijadeveloperscom/booking.ijadevelopers.com
    rm -rf .next
    mv frontend/.next .

    Restart the app in cPanel.