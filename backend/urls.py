from django.urls import path
from . import views
urlpatterns=[path("api/clips",views.clips),path("api/campaigns",views.campaigns),
             path("api/feedback",views.feedback)]

from .demo import asset
urlpatterns += [path("",asset,{"name":"index.html"}),path("demo/<path:name>",asset)]

from .demo import real_media
urlpatterns += [path("media/clips/<str:clip_id>",real_media)]
