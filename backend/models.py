import uuid
from django.db import models

class Campaign(models.Model):
    id=models.UUIDField(primary_key=True,default=uuid.uuid4,editable=False)
    brief=models.JSONField()
    original_query=models.JSONField(null=True)
    catalog_version=models.CharField(max_length=64)

class Vote(models.Model):
    campaign=models.ForeignKey(Campaign,on_delete=models.CASCADE)
    clip=models.CharField(max_length=200)
    verdict=models.CharField(max_length=5)
    class Meta:
        constraints=[models.UniqueConstraint(fields=["campaign","clip"],name="one_vote_per_clip")]
