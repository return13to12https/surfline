$(document).ready(function() {

  var getUrlParameter = function getUrlParameter(sParam) {
      var sPageURL = decodeURIComponent(window.location.search.substring(1)),
          sURLVariables = sPageURL.split('&'),
          sParameterName,
          i;

      for (i = 0; i < sURLVariables.length; i++) {
          sParameterName = sURLVariables[i].split('=');

          if (sParameterName[0] === sParam) {
              return sParameterName[1] === undefined ? true : sParameterName[1];
          }
      }
  };

  $('.order_id').html(getUrlParameter('id'))
  $('.license_count').html(getUrlParameter('license_count'))
  $('.licenses_cost').html(getUrlParameter('licenses_cost'))
  $('.delivery_price').html(getUrlParameter('delivery_price'))
  $('.total_price').html(getUrlParameter('total_price'))

});
