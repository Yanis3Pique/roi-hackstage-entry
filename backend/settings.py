import os
from django.core.management.utils import get_random_secret_key
from ml.catalog import ROOT

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY") or get_random_secret_key()
DEBUG=False
ALLOWED_HOSTS=os.getenv("DJANGO_ALLOWED_HOSTS","localhost,127.0.0.1,testserver").split(",")
INSTALLED_APPS=["backend"]
ROOT_URLCONF="backend.urls"
MIDDLEWARE=["django.middleware.common.CommonMiddleware"]
DEFAULT_AUTO_FIELD="django.db.models.BigAutoField"
if os.getenv("POSTGRES_HOST"):
    DATABASES={"default":{"ENGINE":"django.db.backends.postgresql","HOST":os.environ["POSTGRES_HOST"],
        "NAME":"roi","USER":"roi","PASSWORD":os.environ["POSTGRES_PASSWORD"]}}
else:
    DATABASES={"default":{"ENGINE":"django.db.backends.sqlite3","NAME":ROOT/"demo.sqlite3"}}
